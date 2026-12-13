import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

export const ALLOWED_GEMINI_TTS_VOICES = [
  "Kore",
  "Zephyr",
  "Puck",
  "Charon",
  "Fenrir",
] as const;

export type GeminiTtsVoice = (typeof ALLOWED_GEMINI_TTS_VOICES)[number];

let ttsAiClient: GoogleGenAI | null = null;
let cachedTtsApiKey: string | null = null;

export function getGeminiTtsClient(): GoogleGenAI {
  const key = process.env.MINDSTREAM_GEMINI_KEY?.trim();
  if (!key || key === "MY_GEMINI_API_KEY" || key === "your_gemini_api_key_here") {
    throw new Error("MINDSTREAM_GEMINI_KEY environment variable is not set or invalid.");
  }

  if (!ttsAiClient || cachedTtsApiKey !== key) {
    // speechMetadata and speechConfig require v1beta when using @google/genai >= 3.0.0
    ttsAiClient = new GoogleGenAI({
      apiKey: key,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    cachedTtsApiKey = key;
  }

  return ttsAiClient;
}

export function normalizeTtsVoice(voice?: unknown): GeminiTtsVoice {
  if (
    typeof voice === "string" &&
    (ALLOWED_GEMINI_TTS_VOICES as readonly string[]).includes(voice.trim())
  ) {
    return voice.trim() as GeminiTtsVoice;
  }
  return "Kore";
}

async function generateTtsWithRetry(
  ttsAi: GoogleGenAI,
  params: Parameters<GoogleGenAI["models"]["generateContent"]>[0]
): Promise<GenerateContentResponse> {
  const maxRetries = 2;
  const retryDelayMs = 1500;
  let attempt = 0;

  while (true) {
    try {
      return await ttsAi.models.generateContent(params);
    } catch (error: any) {
      const status =
        error?.status || error?.statusCode || error?.response?.status;
      const msg = String(error?.message || "").toLowerCase();
      const is503 =
        status === 503 ||
        status === "503" ||
        msg.includes("503") ||
        msg.includes("unavailable");

      if (is503 && attempt < maxRetries) {
        attempt++;
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
        continue;
      }
      throw error;
    }
  }
}

export async function synthesizeGeminiSpeech(opts: {
  text: string;
  voiceName?: string;
}): Promise<{
  audioBase64: string;
  mimeType: string;
  voiceName: GeminiTtsVoice;
  model: string;
}> {
  const cleanText = opts.text.trim();
  const voiceName = normalizeTtsVoice(opts.voiceName);
  const ttsAi = getGeminiTtsClient();
  const model = "gemini-3.8-flash-lite-tts";

  const response = await generateTtsWithRetry(ttsAi, {
    model,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: cleanText,
            speechMetadata: {
              style: "Clear, natural, articulate academic narrator reading verbatim.",
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const audioPart = parts.find((p: any) => p?.inlineData?.data);
  const audioBase64 = audioPart?.inlineData?.data;
  const mimeType = audioPart?.inlineData?.mimeType || "audio/wav";

  if (!audioBase64) {
    throw new Error("Gemini TTS returned no audio data.");
  }

  return {
    audioBase64,
    mimeType,
    voiceName,
    model,
  };
}
