import express from "express";
import fs from "fs";
import path from "path";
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

if (process.env.MINDSTREAM_GEMINI_KEY && process.env.MINDSTREAM_GEMINI_KEY.trim() !== "") {
  console.log("MindStream Gemini key found");
} else {
  console.log("MindStream Gemini key missing");
}

// Lazy initialize Gemini client and refresh automatically if MINDSTREAM_GEMINI_KEY changes
let aiClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;
function getGeminiClient(): GoogleGenAI {
  const key = process.env.MINDSTREAM_GEMINI_KEY?.trim();
  if (!key || key === "MY_GEMINI_API_KEY" || key === "your_gemini_api_key_here") {
    throw new Error("MINDSTREAM_GEMINI_KEY environment variable is not set or invalid.");
  }
  if (!aiClient || cachedApiKey !== key) {
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    cachedApiKey = key;
  }
  return aiClient;
}

function sendGeminiJsonError(
  res: express.Response,
  error: any,
  defaultMessage: string,
  extraBody: Record<string, unknown> = {}
) {
  const rawStatus = error?.status || error?.statusCode || error?.response?.status;
  const rawMsg = String(error?.message || "");
  const lowerMsg = rawMsg.toLowerCase();

  if (lowerMsg.includes("mindstream_gemini_key")) {
    // Use 500 rather than 503 so reverse proxies (proxy_intercept_errors) do not replace JSON with warmup HTML.
    res.status(500).json({
      error: "MINDSTREAM_GEMINI_KEY is not configured. Please set it in Settings > Secrets.",
      code: "GEMINI_KEY_MISSING",
      ...extraBody,
    });
    return;
  }

  if (
    rawStatus === 403 ||
    rawStatus === "403" ||
    lowerMsg.includes("permission_denied")
  ) {
    const isBillingOrFreeTier =
      lowerMsg.includes("free tier is not available") ||
      lowerMsg.includes("billing") ||
      lowerMsg.includes("paid tier");
    // Use 500 rather than 403 so reverse proxies do not replace JSON with an HTML 403 Forbidden page.
    res.status(500).json({
      error: isBillingOrFreeTier
        ? "Gemini API access is not enabled on the current project's free tier. Please link billing or select a billing-enabled API key in Settings > Secrets."
        : "Gemini API authorization failed. Please verify your MINDSTREAM_GEMINI_KEY permissions in Settings > Secrets.",
      code: isBillingOrFreeTier ? "GEMINI_BILLING_REQUIRED" : "GEMINI_PERMISSION_DENIED",
      ...extraBody,
    });
    return;
  }

  if (rawStatus === 400 || rawStatus === "400" || lowerMsg.includes("api_key_invalid")) {
    res.status(400).json({
      error: "Gemini API request or key is invalid. Please verify your MINDSTREAM_GEMINI_KEY in Settings > Secrets.",
      code: "GEMINI_INVALID_REQUEST",
      ...extraBody,
    });
    return;
  }

  if (rawStatus === 404 || rawStatus === "404" || lowerMsg.includes("not_found")) {
    res.status(500).json({
      error: "The configured Gemini model could not be found or is unavailable for this API key.",
      code: "GEMINI_MODEL_NOT_FOUND",
      ...extraBody,
    });
    return;
  }

  if (rawStatus === 429 || rawStatus === "429" || lowerMsg.includes("resource_exhausted")) {
    res.status(429).json({
      error: "Gemini API rate limit or quota reached. Please wait a moment or check your billing quota in Settings > Secrets.",
      code: "GEMINI_RATE_LIMIT",
      ...extraBody,
    });
    return;
  }

  res.status(500).json({
    error: defaultMessage,
    code: "GEMINI_API_ERROR",
    ...extraBody,
  });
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
  const parsedPort = Number(process.env.PORT);
  const PORT = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 3000;

  app.set("trust proxy", 1);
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
        sendGeminiJsonError(res, err, "MINDSTREAM_GEMINI_KEY is not configured. Please set it in Settings > Secrets.");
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
          model: "gemini-4-hydrogen",
          contents: loopContents,
          config: {
            systemInstruction,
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
      sendGeminiJsonError(
        res,
        error,
        "An unexpected error occurred connecting to Gemini. Please try again."
      );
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
        sendGeminiJsonError(res, err, "MINDSTREAM_GEMINI_KEY is not configured. Please set it in Settings > Secrets.");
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
      sendGeminiJsonError(
        res,
        error,
        "Unable to generate collaborator recommendations right now. Please try again."
      );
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
      sendGeminiJsonError(res, error, "Unable to synthesize speech with Gemini TTS.", {
        fallbackRecommended: true,
      });
    }
  });

  // Health check route
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Ensure unmatched /api/* routes always return structured JSON (never HTML)
  app.all("/api/*", (req, res) => {
    res.status(404).json({
      error: `API endpoint not found: ${req.method} ${req.path}`,
      code: "API_NOT_FOUND",
    });
  });

  // Ensure malformed JSON bodies or API middleware errors return JSON
  app.use(
    (
      err: any,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith("/api/")) {
        console.error("API Middleware Error:", err);
        res.status(err?.status && err.status < 500 ? err.status : 400).json({
          error: err?.message || "Invalid API request.",
          code: "API_REQUEST_ERROR",
        });
        return;
      }
      next(err);
    }
  );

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

  const isCompiledServer = path.basename(process.argv[1] || "") === "server.cjs";
  const isProduction =
    process.env.NODE_ENV === "production" ||
    (process.env.NODE_ENV !== "development" && isCompiledServer);

  // Integrate Vite middleware in development; serve compiled static assets in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    // Prevent bundled server files inside dist/ from being served statically
    app.use((req, res, next) => {
      if (req.path === "/server.cjs" || req.path === "/server.cjs.map") {
        res.status(404).end();
        return;
      }
      next();
    });
    app.use(
      express.static(distPath, {
        index: false,
        maxAge: "1y",
        setHeaders(res, filePath) {
          if (filePath.endsWith(".html")) {
            res.setHeader("Cache-Control", "no-cache");
          }
        },
      })
    );
    app.get("*", (req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express full-stack server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
