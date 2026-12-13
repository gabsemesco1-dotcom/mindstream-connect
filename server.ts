import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import dotenv from "dotenv";
import {
  TASK_TOOL_DECLARATIONS,
  AiTaskOperation,
  PendingTaskDelete,
  buildTaskSystemInstruction,
  executeTaskToolCall,
  isValidIsoDate,
  normalizeClientTasks,
} from "./server/taskTools";
import {
  generateStudentRecommendations,
  normalizeDemoProfiles,
} from "./server/connectRecommender";
import { synthesizeGeminiSpeech } from "./server/tts";

dotenv.config();

if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() !== "") {
  console.log("Gemini key found");
} else {
  console.log("Gemini key missing");
}

// Lazy initialize Gemini client to prevent startup crash if key is missing
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key === "MY_GEMINI_API_KEY" || key === "") {
      throw new Error("GEMINI_API_KEY environment variable is not set or invalid.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

async function generateWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI["models"]["generateContent"]>[0]
): Promise<GenerateContentResponse> {
  const maxRetries = 3;
  const retryDelayMs = 2000;
  let attempt = 0;

  while (true) {
    try {
      return await ai.models.generateContent(params);
    } catch (error: any) {
      const status = error?.status || error?.statusCode || error?.response?.status;
      const msg = String(error?.message || "").toLowerCase();
      const is503 =
        status === 503 ||
        status === "503" ||
        msg.includes("503") ||
        msg.includes("unavailable");

      if (is503 && attempt < maxRetries) {
        attempt++;
        console.log(
          `Retrying Gemini request in ${retryDelayMs / 1000}s due to 503 UNAVAILABLE (Retry ${attempt}/${maxRetries})...`
        );
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
        continue;
      }
      throw error;
    }
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "1mb" }));

  // API endpoint for server-side Gemini Study Assistant & Task Operations
  app.post("/api/gemini/chat", async (req, res) => {
    try {
      const {
        message,
        history,
        tasks: rawTasks,
        currentDate: rawCurrentDate,
        pendingDeleteTaskId,
      } = req.body;

      if (!message || typeof message !== "string" || !message.trim()) {
        res.status(400).json({ error: "Message is required." });
        return;
      }

      let ai: GoogleGenAI;
      try {
        ai = getGeminiClient();
      } catch (err: any) {
        console.warn("Gemini Client init issue:", err.message);
        res.status(503).json({
          error: "GEMINI_API_KEY is not configured. Please set it in Settings > Secrets.",
        });
        return;
      }

      const now = new Date();
      const serverToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const currentDate = isValidIsoDate(rawCurrentDate)
        ? rawCurrentDate.trim()
        : serverToday;

      const workingTasks = normalizeClientTasks(rawTasks);
      const safePendingId =
        typeof pendingDeleteTaskId === "string" && pendingDeleteTaskId.trim()
          ? pendingDeleteTaskId.trim()
          : null;
      const pendingDeleteTask = safePendingId
        ? workingTasks.find((t) => t.id === safePendingId) ?? null
        : null;

      const systemInstruction = buildTaskSystemInstruction({
        currentDate,
        tasks: workingTasks,
        pendingDeleteTask,
      });

      const loopContents: any[] = [];
      if (Array.isArray(history)) {
        history.forEach((h: any) => {
          if (h && typeof h.text === "string" && h.text.trim()) {
            loopContents.push({
              role: h.role === "user" ? "user" : "model",
              parts: [{ text: h.text }],
            });
          }
        });
      }
      loopContents.push({
        role: "user",
        parts: [{ text: message.trim() }],
      });

      const operations: AiTaskOperation[] = [];
      let pendingDelete: PendingTaskDelete | null = null;

      const isExplicitRejection =
        /\b(no|cancel|keep|don't|do not|stop|nevermind|never mind|abort)\b/i.test(
          message
        );
      const isExplicitAffirmation =
        /\b(yes|confirm|delete|remove|proceed|sure|go ahead|do it|ok|okay|yep|yeah)\b/i.test(
          message
        );

      let response: GenerateContentResponse | null = null;
      const maxToolRounds = 5;

      for (let round = 0; round < maxToolRounds; round++) {
        response = await generateWithRetry(ai, {
          model: "gemini-2.5-flash",
          contents: loopContents,
          config: {
            systemInstruction,
            temperature: 0.3,
            tools: [{ functionDeclarations: TASK_TOOL_DECLARATIONS }],
          },
        });

        const calls = response.functionCalls;
        if (!calls || calls.length === 0) {
          break;
        }

        const modelContent = response.candidates?.[0]?.content;
        if (modelContent) {
          loopContents.push(modelContent);
        }

        const functionResponseParts: any[] = [];

        for (const call of calls) {
          const fnName = call.name || "";
          const fnArgs =
            call.args && typeof call.args === "object"
              ? (call.args as Record<string, unknown>)
              : {};

          let result: Record<string, unknown>;
          if (
            fnName === "confirm_delete_task" &&
            (isExplicitRejection || !isExplicitAffirmation)
          ) {
            result = {
              success: false,
              status: "confirmation_required",
              error:
                "User message did not explicitly confirm deletion (or requested cancellation). Do not delete the task.",
            };
          } else {
            result = executeTaskToolCall(fnName, fnArgs, {
              workingTasks,
              operations,
              currentDate,
              pendingDeleteTaskId: safePendingId,
              setPendingDelete: (pd) => {
                pendingDelete = pd;
              },
            });
          }

          functionResponseParts.push({
            functionResponse: {
              id: call.id,
              name: fnName,
              response: result,
            },
          });
        }

        loopContents.push({
          role: "user",
          parts: functionResponseParts,
        });
      }

      const finalText = (response?.text ?? "").trim();
      res.json({
        text:
          finalText ||
          "I processed your request. Let me know if you'd like any further changes to your tasks.",
        operations,
        pendingDelete,
      });
    } catch (error: any) {
      console.error("Gemini API Error:", error);
      const status = error?.status || error?.statusCode || error?.response?.status;
      if (status === 400 || status === 403) {
        res.status(status).json({
          error:
            "Gemini API authorization failed. Please verify your GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: "Gemini API rate limit reached. Please try again shortly.",
        });
        return;
      }
      res.status(500).json({
        error: "An unexpected error occurred connecting to Gemini. Please try again.",
      });
    }
  });

  // API endpoint for server-side Gemini collaborator recommendations (Connect Hub)
  app.post("/api/gemini/recommend-students", async (req, res) => {
    try {
      const {
        interests,
        studentLevel,
        activeSubjects,
        joinedCommunities,
        profiles: rawProfiles,
      } = req.body;

      const cleanInterests =
        typeof interests === "string" ? interests.trim() : "";
      const cleanSubjects = Array.isArray(activeSubjects)
        ? activeSubjects.filter((s): s is string => typeof s === "string")
        : [];
      const cleanCommunities = Array.isArray(joinedCommunities)
        ? joinedCommunities.filter((s): s is string => typeof s === "string")
        : [];

      if (!cleanInterests && cleanSubjects.length === 0 && cleanCommunities.length === 0) {
        res.status(400).json({
          error: "Please enter at least one interest, subject, or community to generate recommendations.",
        });
        return;
      }

      const profiles = normalizeDemoProfiles(rawProfiles);
      if (profiles.length === 0) {
        res.status(400).json({ error: "No demonstration profiles available to analyze." });
        return;
      }

      let ai: GoogleGenAI;
      try {
        ai = getGeminiClient();
      } catch (err: any) {
        console.warn("Gemini Client init issue:", err.message);
        res.status(503).json({
          error: "GEMINI_API_KEY is not configured. Please set it in Settings > Secrets.",
        });
        return;
      }

      const result = await generateStudentRecommendations({
        ai,
        userInterests: cleanInterests || cleanSubjects.join(", ") || cleanCommunities.join(", "),
        studentLevel: typeof studentLevel === "string" ? studentLevel : "Student",
        activeSubjects: cleanSubjects,
        joinedCommunities: cleanCommunities,
        profiles,
      });

      res.json(result);
    } catch (error: any) {
      console.error("Gemini Recommendation Error:", error);
      const status = error?.status || error?.statusCode || error?.response?.status;
      if (status === 400 || status === 403) {
        res.status(status).json({
          error: "Gemini API authorization failed. Please verify your GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: "Gemini API rate limit reached. Please try again shortly.",
        });
        return;
      }
      res.status(500).json({
        error: "Unable to generate collaborator recommendations right now. Please try again.",
      });
    }
  });

  // API endpoint for dedicated server-side Gemini Text-to-Speech (Read Aloud)
  app.post("/api/gemini/tts", async (req, res) => {
    try {
      const { text, voiceName } = req.body ?? {};
      if (typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Text is required for speech synthesis." });
        return;
      }

      const trimmedText = text.trim();
      if (trimmedText.length > 2500) {
        res.status(400).json({
          error: "Chunk exceeds 2500 characters. Split long passages into sentence chunks.",
        });
        return;
      }

      const result = await synthesizeGeminiSpeech({
        text: trimmedText,
        voiceName,
      });

      res.json(result);
    } catch (error: any) {
      console.error("Gemini TTS Error:", error);
      const status = error?.status || error?.statusCode || error?.response?.status;
      if (
        typeof error?.message === "string" &&
        error.message.includes("GEMINI_API_KEY")
      ) {
        res.status(503).json({
          error: "GEMINI_API_KEY is not configured. Please set it in Settings > Secrets.",
          fallbackRecommended: true,
        });
        return;
      }
      if (status === 400 || status === 403) {
        res.status(status).json({
          error: "Gemini TTS authorization failed. Verify GEMINI_API_KEY permissions.",
          fallbackRecommended: true,
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: "Gemini TTS rate limit reached.",
          fallbackRecommended: true,
        });
        return;
      }
      res.status(500).json({
        error: "Unable to synthesize speech with Gemini TTS.",
        fallbackRecommended: true,
      });
    }
  });

  // Health check route
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // OAuth Callback Route to handle redirects and notify parent iframe
  app.get(['/auth/callback', '/auth/callback/'], (req, res) => {
    res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Authenticating...</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              height: 100vh;
              background-color: #f9f9ff;
              color: #151c27;
              margin: 0;
            }
            .spinner {
              width: 40px;
              height: 40px;
              border: 4px solid #f3f3f3;
              border-top: 4px solid #3525cd;
              border-radius: 50%;
              animation: spin 1s linear infinite;
              margin-bottom: 20px;
            }
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          </style>
        </head>
        <body>
          <div class="spinner"></div>
          <h2>Completing Sign In...</h2>
          <p>This window will close automatically once authentication is finished.</p>
          <script>
            if (window.opener) {
              window.opener.postMessage({ 
                type: 'OAUTH_AUTH_SUCCESS',
                hash: window.location.hash,
                search: window.location.search
              }, '*');
              setTimeout(() => {
                window.close();
              }, 1500);
            } else {
              window.location.href = '/';
            }
          </script>
        </body>
      </html>
    `);
  });

  // Integrate Vite middleware in development to handle client assets hot loading
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express full-stack server listening on http://localhost:${PORT}`);
  });
}

startServer();
