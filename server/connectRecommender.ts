import { GoogleGenAI, Type } from "@google/genai";

export interface DemoProfileSummary {
  id: string;
  name: string;
  country: string;
  academicLevel: string;
  discipline: string;
  skills: string[];
  interests: string[];
  bio: string;
}

export interface ValidatedStudentRecommendation {
  studentId: string;
  explanation: string;
  sharedTopics: string[];
  suggestedStarter: string;
}

export interface ConnectRecommendationResponse {
  summary: string;
  recommendations: ValidatedStudentRecommendation[];
}

export function normalizeDemoProfiles(raw: unknown): DemoProfileSummary[] {
  if (!Array.isArray(raw)) return [];
  const result: DemoProfileSummary[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.id !== "string" || !obj.id.trim()) continue;
    if (typeof obj.name !== "string" || !obj.name.trim()) continue;
    result.push({
      id: obj.id.trim(),
      name: obj.name.trim(),
      country: typeof obj.country === "string" ? obj.country.trim() : "",
      academicLevel:
        typeof obj.academicLevel === "string" ? obj.academicLevel.trim() : "",
      discipline:
        typeof obj.discipline === "string" ? obj.discipline.trim() : "",
      skills: Array.isArray(obj.skills)
        ? obj.skills.filter((s): s is string => typeof s === "string").slice(0, 10)
        : [],
      interests: Array.isArray(obj.interests)
        ? obj.interests
            .filter((s): s is string => typeof s === "string")
            .slice(0, 10)
        : [],
      bio: typeof obj.bio === "string" ? obj.bio.trim().slice(0, 600) : "",
    });
  }
  return result;
}

export async function generateStudentRecommendations(opts: {
  ai: GoogleGenAI;
  userInterests: string;
  studentLevel: string;
  activeSubjects: string[];
  joinedCommunities: string[];
  profiles: DemoProfileSummary[];
}): Promise<ConnectRecommendationResponse> {
  const {
    ai,
    userInterests,
    studentLevel,
    activeSubjects,
    joinedCommunities,
    profiles,
  } = opts;

  const validIds = new Set(profiles.map((p) => p.id));

  const systemInstruction =
    "You are MindStream Connect's Collaborator Matchmaker.\n" +
    "Analyze the current user's stated interests, academic level, active task subjects, and joined communities against the provided list of seeded demonstration student profiles.\n" +
    "Select 3 to 4 demonstration profiles that offer the strongest complementary academic or project overlap.\n\n" +
    "STRICT RULES:\n" +
    "1. ONLY return studentId values that appear verbatim in the provided DEMO_PROFILES JSON.\n" +
    "2. NEVER invent compatibility percentages, numerical scores, or rankings.\n" +
    "3. NEVER claim that these demonstration profiles belong to real active accounts; refer to them clearly as demonstration collaborator profiles.\n" +
    "4. Provide grounded, specific explanations citing their actual discipline, skills, or interests, plus 2-4 sharedTopics and a concrete suggestedStarter collaboration idea.";

  const userPayload = {
    currentUserContext: {
      academicLevel: studentLevel || "Student",
      statedInterests: userInterests,
      activeTaskSubjects: activeSubjects.slice(0, 12),
      joinedCommunities: joinedCommunities.slice(0, 10),
    },
    DEMO_PROFILES: profiles,
  };

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: JSON.stringify(userPayload),
    config: {
      systemInstruction,
      temperature: 0.3,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description:
              "A concise 1-2 sentence synthesis of why these demonstration collaborators align with the user's interests.",
          },
          recommendations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                studentId: {
                  type: Type.STRING,
                  description: "Exact id from DEMO_PROFILES.",
                },
                explanation: {
                  type: Type.STRING,
                  description:
                    "Qualitative explanation of why this demonstration student fits the user's interests and goals (no percentages or numeric scores).",
                },
                sharedTopics: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "2 to 4 overlapping skills, subjects, or interests.",
                },
                suggestedStarter: {
                  type: Type.STRING,
                  description:
                    "One concrete study session, paper review, or mini-project starter topic.",
                },
              },
              required: [
                "studentId",
                "explanation",
                "sharedTopics",
                "suggestedStarter",
              ],
            },
          },
        },
        required: ["summary", "recommendations"],
      },
    },
  });

  const rawJson = (response.text ?? "{}").trim();
  const parsed = JSON.parse(rawJson) as {
    summary?: unknown;
    recommendations?: unknown;
  };

  const seenIds = new Set<string>();
  const validated: ValidatedStudentRecommendation[] = [];

  if (Array.isArray(parsed.recommendations)) {
    for (const rec of parsed.recommendations) {
      if (!rec || typeof rec !== "object") continue;
      const obj = rec as Record<string, unknown>;
      const sid = typeof obj.studentId === "string" ? obj.studentId.trim() : "";
      if (!sid || !validIds.has(sid) || seenIds.has(sid)) continue;
      seenIds.add(sid);

      const explanation =
        typeof obj.explanation === "string" ? obj.explanation.trim() : "";
      if (!explanation) continue;

      const sharedTopics = Array.isArray(obj.sharedTopics)
        ? obj.sharedTopics
            .filter((t): t is string => typeof t === "string" && Boolean(t.trim()))
            .map((t) => t.trim())
            .slice(0, 4)
        : [];

      const suggestedStarter =
        typeof obj.suggestedStarter === "string"
          ? obj.suggestedStarter.trim()
          : "";

      validated.push({
        studentId: sid,
        explanation,
        sharedTopics,
        suggestedStarter,
      });
    }
  }

  return {
    summary:
      typeof parsed.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim()
        : "Matched demonstration collaborator profiles based on your current interests and academic focus.",
    recommendations: validated.slice(0, 4),
  };
}
