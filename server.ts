import express from "express";
import type { Request, Response } from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_MODES = ["ask", "notes", "mcq", "exam_guide", "roadmap", "explain", "revision"] as const;
type StudyMode = (typeof VALID_MODES)[number];

interface McqQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: string;
}

interface McqPayload {
  title: string;
  summary: string;
  questions: McqQuestion[];
}

interface ExamGuidePayload {
  title: string;
  overview: string;
  examStrategy: string;
  studyRoadmap: Array<{
    phase: string;
    duration: string;
    focus: string;
    deliverable: string;
  }>;
  highYieldConcepts: Array<{
    concept: string;
    summary: string;
    formulaOrRule: string;
  }>;
  commonMistakes: Array<{
    mistake: string;
    fix: string;
  }>;
  practicePrompts: Array<{
    question: string;
    modelOutline: string;
  }>;
}

interface RoadmapPayload {
  title: string;
  goalSummary: string;
  prerequisites: string[];
  weeks: Array<{
    week: number;
    theme: string;
    objective: string;
    topics: string[];
    practiceTask: string;
    milestone: string;
    estimatedHours: number;
  }>;
  capstone: string;
}

interface RevisionPayload {
  title: string;
  overview: string;
  keyPoints: Array<{ heading: string; detail: string }>;
  keyTerms: Array<{ term: string; definition: string }>;
  recallCards: Array<{ question: string; answer: string }>;
}

interface IncomingChatMessage {
  role: "user" | "assistant";
  content: string;
}

const MODE_INSTRUCTIONS: Record<StudyMode, string> = {
  ask: "Answer the college student's academic question clearly and accurately. Start with a direct summary answer, then walk through the reasoning step by step with concrete examples and a brief takeaway. Use clean Markdown headings, bullet lists, and tables or code blocks where helpful. If any detail is uncertain or depends on course convention, state that plainly.",
  notes:
    "Create concise, exam-ready short notes formatted in clean Markdown for a college student. Include: Core Definitions, Key Concepts & Mechanisms, Worked Examples or Comparisons (use a Markdown table when comparing concepts), Essential Formulas or Rules, and Common Exam Pitfalls. Keep prose tight, scannable, and directly useful for studying.",
  mcq: "Generate rigorous, college-level exam multiple-choice questions with exactly four distinct options per question, a single unambiguous correct answer, and a concise explanation clarifying why the right option is correct.",
  exam_guide:
    "Create a comprehensive, structured college exam preparation guide with an exam strategy, phased study roadmap, high-yield concepts and formulas, common mistakes to avoid, and practice short-answer prompts with model answer outlines.",
  roadmap:
    "Design a realistic, progressive week-by-week college learning roadmap tailored to the student's subject, academic level, duration, weekly study hours, and learning goal. Each week must build logically on the previous week with concrete topics, an applied practice task, and a measurable mastery milestone.",
  explain:
    "Explain this difficult college-level concept from first principles in clean Markdown. Structure the response into: Plain-Language Overview, Intuitive Analogy, Step-by-Step Breakdown, Concrete Worked Example, and Common Misconceptions Clarified.",
  revision:
    "Create a high-yield quick revision sheet with concise key points, an essential terminology glossary, and self-test active-recall question/answer pairs designed for rapid pre-exam review.",
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("MISSING_API_KEY");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";
const VALID_MODEL_PATTERN = /^(models\/)?gemini-[a-z0-9.-]+$/i;

function getModelName(): string {
  const raw = (process.env.GEMINI_MODEL || "").trim().replace(/^["']|["']$/g, "");
  if (raw && VALID_MODEL_PATTERN.test(raw)) {
    return raw;
  }
  return DEFAULT_GEMINI_MODEL;
}

function isRetryableError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = err instanceof Error ? err.message : "";
  return /ECONNRESET|ETIMEDOUT|fetch failed|unavailable|RESOURCE_EXHAUSTED/i.test(msg);
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableError(err)) {
        const status = (err as { status?: number })?.status;
        const baseDelay = status === 429 ? 2000 : 600;
        const delayMs = baseDelay * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function handleApiError(error: unknown, res: Response) {
  console.error("Gemini API error:", error);

  if (error instanceof Error && error.message === "MISSING_API_KEY") {
    return res.status(500).json({
      error:
        "Gemini API key is not configured on the server. Please verify GEMINI_API_KEY in Settings > Secrets.",
    });
  }

  const status = (error as { status?: number })?.status;
  const rawMessage = error instanceof Error ? error.message : String(error ?? "");

  if (
    status === 403 ||
    /API_KEY_INVALID|PERMISSION_DENIED|API key not valid/i.test(rawMessage)
  ) {
    return res.status(status === 403 ? 403 : 400).json({
      error:
        "API key authentication failed. Please check or select a valid Gemini API key in Settings > Secrets.",
    });
  }
  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(rawMessage)) {
    return res.status(429).json({
      error:
        "Rate limit reached. Please wait a moment and try again, or check your API quota in Settings > Secrets.",
    });
  }
  if (status === 404 || /NOT_FOUND/i.test(rawMessage)) {
    return res.status(502).json({
      error: "The configured Gemini model could not be found. Please check GEMINI_MODEL.",
    });
  }

  return res.status(status && status >= 400 && status < 600 ? status : 500).json({
    error: rawMessage || "Unexpected server error. Please try again.",
  });
}

function formatMcqAsText(mcq: McqPayload, subject: string, level: string): string {
  const lines: string[] = [
    mcq.title,
    `Subject: ${subject} | Level: ${level} | Total Questions: ${mcq.questions.length}`,
    "",
    mcq.summary,
    "",
    "QUESTIONS",
    "---------",
  ];

  const letters = ["A", "B", "C", "D"];
  mcq.questions.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q.question} [${q.difficulty}]`);
    q.options.forEach((opt, optIdx) => {
      lines.push(`   ${letters[optIdx] ?? optIdx + 1}) ${opt}`);
    });
    lines.push("");
  });

  lines.push("ANSWER KEY & EXPLANATIONS", "-------------------------");
  mcq.questions.forEach((q, idx) => {
    const letter = letters[q.correctIndex] ?? String(q.correctIndex + 1);
    const correctText = q.options[q.correctIndex] ?? "";
    lines.push(`${idx + 1}. ${letter}) ${correctText}`);
    lines.push(`   Explanation: ${q.explanation}`);
    lines.push("");
  });

  return lines.join("\n").trim();
}

function formatExamGuideAsText(guide: ExamGuidePayload, subject: string, level: string): string {
  const lines: string[] = [
    guide.title,
    `Subject: ${subject} | Level: ${level}`,
    "",
    "EXAM OVERVIEW",
    "-------------",
    guide.overview,
    "",
    "STRATEGY",
    "--------",
    guide.examStrategy,
    "",
    "STUDY ROADMAP",
    "-------------",
  ];

  guide.studyRoadmap.forEach((step, idx) => {
    lines.push(`${idx + 1}. ${step.phase} (${step.duration})`);
    lines.push(`   Focus: ${step.focus}`);
    lines.push(`   Target Deliverable: ${step.deliverable}`);
  });

  lines.push("", "HIGH-YIELD CONCEPTS & FORMULAS", "------------------------------");
  guide.highYieldConcepts.forEach((item) => {
    lines.push(`- ${item.concept}: ${item.summary}`);
    if (item.formulaOrRule) {
      lines.push(`  Key Formula / Rule: ${item.formulaOrRule}`);
    }
  });

  lines.push("", "COMMON EXAM MISTAKES TO AVOID", "-----------------------------");
  guide.commonMistakes.forEach((item, idx) => {
    lines.push(`${idx + 1}. Pitfall: ${item.mistake}`);
    lines.push(`   Fix: ${item.fix}`);
  });

  lines.push("", "PRACTICE SHORT-ANSWER PROMPTS", "-----------------------------");
  guide.practicePrompts.forEach((item, idx) => {
    lines.push(`Q${idx + 1}: ${item.question}`);
    lines.push(`Model Outline: ${item.modelOutline}`);
    lines.push("");
  });

  return lines.join("\n").trim();
}

function formatRoadmapAsText(roadmap: RoadmapPayload, subject: string, level: string): string {
  const lines: string[] = [
    roadmap.title,
    `Subject: ${subject} | Level: ${level} | Duration: ${roadmap.weeks.length} Weeks`,
    "",
    "GOAL OVERVIEW",
    "-------------",
    roadmap.goalSummary,
    "",
  ];

  if (roadmap.prerequisites.length > 0) {
    lines.push("RECOMMENDED PREREQUISITES", "-------------------------");
    roadmap.prerequisites.forEach((p, idx) => {
      lines.push(`${idx + 1}. ${p}`);
    });
    lines.push("");
  }

  lines.push("WEEK-BY-WEEK LEARNING PLAN", "--------------------------");
  roadmap.weeks.forEach((w) => {
    lines.push(`Week ${w.week}: ${w.theme} (~${w.estimatedHours} hrs)`);
    lines.push(`Objective: ${w.objective}`);
    lines.push(`Topics: ${w.topics.join("; ")}`);
    lines.push(`Practice Task: ${w.practiceTask}`);
    lines.push(`Milestone: ${w.milestone}`);
    lines.push("");
  });

  if (roadmap.capstone) {
    lines.push("FINAL MASTERY CAPSTONE", "----------------------", roadmap.capstone);
  }

  return lines.join("\n").trim();
}

function formatRevisionAsText(rev: RevisionPayload, subject: string, level: string): string {
  const lines: string[] = [
    rev.title,
    `Subject: ${subject} | Level: ${level}`,
    "",
    "OVERVIEW",
    "--------",
    rev.overview,
    "",
    "HIGH-YIELD POINTS",
    "-----------------",
  ];

  rev.keyPoints.forEach((pt, idx) => {
    lines.push(`${idx + 1}. ${pt.heading}: ${pt.detail}`);
  });

  lines.push("", "KEY TERMS & FORMULAS", "--------------------");
  rev.keyTerms.forEach((item) => {
    lines.push(`- ${item.term}: ${item.definition}`);
  });

  lines.push("", "SELF-TEST RECALL QUESTIONS", "--------------------------");
  rev.recallCards.forEach((card, idx) => {
    lines.push(`Q${idx + 1}: ${card.question}`);
    lines.push(`A${idx + 1}: ${card.answer}`);
    lines.push("");
  });

  return lines.join("\n").trim();
}

async function generateMcqBatch(
  ai: GoogleGenAI,
  model: string,
  systemInstruction: string,
  params: {
    subject: string;
    level: string;
    topic: string;
    count: number;
    difficulty: string;
    focusScope?: string;
  }
): Promise<McqPayload> {
  const prompt = `Task: ${MODE_INSTRUCTIONS.mcq}
Subject: ${params.subject}
Education Level: ${params.level}
Number of Questions: Generate EXACTLY ${params.count} unique questions.
Difficulty: ${params.difficulty}
Topic: ${params.topic}
${params.focusScope ? `Batch Focus Scope: ${params.focusScope}` : ""}

Requirements:
- Return exactly ${params.count} distinct questions.
- Every question must have exactly 4 concise, plausible options without A/B/C/D prefixes.
- correctIndex must be an integer 0, 1, 2, or 3 pointing to the single correct option.
- Keep explanations clear and concise (1-2 sentences) so the full exam set remains crisp and well-structured.`;

  const response = await callWithRetry(() =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: "A concise exam quiz title for this topic.",
            },
            summary: {
              type: Type.STRING,
              description: "One-sentence overview of what this practice test assesses.",
            },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.INTEGER },
                  question: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Exactly four distinct answer options without A/B/C/D prefixes.",
                  },
                  correctIndex: {
                    type: Type.INTEGER,
                    description: "Zero-based index (0-3) of the correct option.",
                  },
                  explanation: {
                    type: Type.STRING,
                    description: "Concise academic explanation of the correct answer.",
                  },
                  difficulty: {
                    type: Type.STRING,
                    description: "Easy, Medium, or Hard.",
                  },
                },
                required: [
                  "id",
                  "question",
                  "options",
                  "correctIndex",
                  "explanation",
                  "difficulty",
                ],
              },
            },
          },
          required: ["title", "summary", "questions"],
        },
      },
    })
  );

  const rawJson = (response.text ?? "").trim();
  if (!rawJson) {
    throw new Error("No quiz content was returned. Please try again.");
  }

  return JSON.parse(rawJson) as McqPayload;
}

function normalizeMcqQuestions(rawQuestions: McqQuestion[], fallbackDifficulty: string): McqQuestion[] {
  return rawQuestions.map((q, idx) => {
    const opts = Array.isArray(q.options) ? q.options.slice(0, 4) : [];
    while (opts.length < 4) {
      opts.push(`Option ${opts.length + 1}`);
    }
    const safeIndex =
      typeof q.correctIndex === "number" && q.correctIndex >= 0 && q.correctIndex < opts.length
        ? q.correctIndex
        : 0;
    return {
      id: idx + 1,
      question: String(q.question || "").trim(),
      options: opts.map((o) => String(o).replace(/^[A-Da-d][).:]\s*/, "").trim()),
      correctIndex: safeIndex,
      explanation: String(q.explanation || "").trim(),
      difficulty: String(q.difficulty || fallbackDifficulty).trim(),
    };
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "64kb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", app: "AI Student Study Buddy" });
  });

  // Multi-turn academic chatbot endpoint
  app.post("/api/chat", async (req: Request, res: Response) => {
    try {
      const { messages, subject, level } = req.body ?? {};

      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: "Please enter a message to ask the AI tutor." });
      }

      const sanitized: IncomingChatMessage[] = messages
        .filter(
          (m): m is IncomingChatMessage =>
            Boolean(m) &&
            (m.role === "user" || m.role === "assistant") &&
            typeof m.content === "string" &&
            m.content.trim().length > 0
        )
        .slice(-16)
        .map((m) => ({
          role: m.role,
          content: m.content.trim().slice(0, 4000),
        }));

      if (sanitized.length === 0 || sanitized[sanitized.length - 1].role !== "user") {
        return res.status(400).json({ error: "The latest message must be a student question." });
      }

      const cleanSubject =
        typeof subject === "string" && subject.trim()
          ? subject.trim().slice(0, 80)
          : "Computer Science";
      const cleanLevel =
        typeof level === "string" && level.trim()
          ? level.trim().slice(0, 40)
          : "Undergraduate";

      const ai = getAiClient();
      const model = getModelName();

      const systemInstruction = `You are AI Student Study Buddy, an expert college academic tutor specializing in ${cleanSubject} (${cleanLevel} level).
Help the student understand concepts deeply using clear step-by-step explanations, worked examples, formulas, and structured Markdown formatting.
Be accurate, concise, and supportive. When appropriate, end with a brief check-in or suggested next concept to explore. If a detail is uncertain, state so clearly.`;

      const contents = sanitized.map((msg) => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }],
      }));

      const response = await callWithRetry(() =>
        ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
          },
        })
      );

      const reply = (response.text ?? "").trim();
      if (!reply) {
        return res.status(502).json({
          error: "The AI tutor returned an empty reply. Please try asking again.",
        });
      }

      return res.json({ reply });
    } catch (error: unknown) {
      return handleApiError(error, res);
    }
  });

  // Study material generator endpoint (Notes, MCQ 10/20/50, Exam Guide, Roadmap, Explain, Revision, Ask)
  app.post("/api/generate", async (req: Request, res: Response) => {
    try {
      const { mode, topic, subject, level, count, difficulty, weeks, weeklyHours } = req.body ?? {};

      if (!VALID_MODES.includes(mode)) {
        return res.status(400).json({ error: "Please choose a valid study tool." });
      }

      if (typeof topic !== "string" || !topic.trim() || topic.trim().length > 5000) {
        return res.status(400).json({
          error: "Please enter a valid topic or question (maximum 5,000 characters).",
        });
      }

      const cleanMode = mode as StudyMode;
      const cleanTopic = topic.trim();
      const cleanSubject =
        typeof subject === "string" && subject.trim()
          ? subject.trim().slice(0, 80)
          : "Computer Science";
      const cleanLevel =
        typeof level === "string" && level.trim()
          ? level.trim().slice(0, 40)
          : "Undergraduate";
      const requestedCount = Number(count);
      const cleanCount = [10, 20, 50].includes(requestedCount) ? requestedCount : 10;
      const cleanDifficulty =
        typeof difficulty === "string" && difficulty.trim()
          ? difficulty.trim().slice(0, 20)
          : "Mixed";

      const ai = getAiClient();
      const model = getModelName();

      const systemInstruction = `You are AI Student Study Buddy, an expert college academic tutor and curriculum designer.
Always adapt depth, terminology, and examples to the student's education level (${cleanLevel}) and subject (${cleanSubject}).
Be factually rigorous, well-structured, and concise without filler. If a fact is uncertain or contested, state so clearly.`;

      if (cleanMode === "mcq") {
        let mcqData: McqPayload;

        if (cleanCount === 50) {
          // Two sequential 25-question batches avoid output truncation and free-tier concurrency spikes
          const batchA = await generateMcqBatch(ai, model, systemInstruction, {
            subject: cleanSubject,
            level: cleanLevel,
            topic: cleanTopic,
            count: 25,
            difficulty: cleanDifficulty,
            focusScope:
              "Part 1 (Questions 1-25): Foundational theory, key definitions, core laws/principles, and standard conceptual checks.",
          });

          const batchB = await generateMcqBatch(ai, model, systemInstruction, {
            subject: cleanSubject,
            level: cleanLevel,
            topic: cleanTopic,
            count: 25,
            difficulty: cleanDifficulty,
            focusScope:
              "Part 2 (Questions 26-50): Applied problem-solving, analytical comparisons, edge cases, calculations, and real-world exam scenarios. Avoid repeating basic definition questions from Part 1.",
          });

          const combined = normalizeMcqQuestions(
            [...(batchA.questions || []), ...(batchB.questions || [])],
            cleanDifficulty
          );

          mcqData = {
            title: batchA.title || `${cleanSubject} Comprehensive Exam (50 MCQs)`,
            summary:
              batchA.summary ||
              `Comprehensive 50-question college practice exam covering ${cleanTopic}.`,
            questions: combined,
          };
        } else {
          const singleBatch = await generateMcqBatch(ai, model, systemInstruction, {
            subject: cleanSubject,
            level: cleanLevel,
            topic: cleanTopic,
            count: cleanCount,
            difficulty: cleanDifficulty,
          });

          mcqData = {
            title: singleBatch.title || `${cleanSubject} Practice Test`,
            summary: singleBatch.summary || `Practice questions on ${cleanTopic}.`,
            questions: normalizeMcqQuestions(singleBatch.questions || [], cleanDifficulty),
          };
        }

        return res.json({
          text: formatMcqAsText(mcqData, cleanSubject, cleanLevel),
          mcqData,
        });
      }

      if (cleanMode === "exam_guide") {
        const prompt = `Task: ${MODE_INSTRUCTIONS.exam_guide}
Subject: ${cleanSubject}
Education Level: ${cleanLevel}
Exam Topic / Syllabus Scope: ${cleanTopic}

Provide:
- A crisp overview and actionable exam strategy.
- A 4-step structured study roadmap with recommended durations, focus areas, and concrete deliverables.
- 6 to 8 high-yield concepts with concise summaries and key formulas/rules.
- 4 to 5 common exam mistakes with exact fixes.
- 4 realistic college short-answer/essay exam prompts with concise model answer outlines.`;

        const response = await callWithRetry(() =>
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              systemInstruction,
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  overview: { type: Type.STRING },
                  examStrategy: { type: Type.STRING },
                  studyRoadmap: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        phase: { type: Type.STRING },
                        duration: { type: Type.STRING },
                        focus: { type: Type.STRING },
                        deliverable: { type: Type.STRING },
                      },
                      required: ["phase", "duration", "focus", "deliverable"],
                    },
                  },
                  highYieldConcepts: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        concept: { type: Type.STRING },
                        summary: { type: Type.STRING },
                        formulaOrRule: { type: Type.STRING },
                      },
                      required: ["concept", "summary", "formulaOrRule"],
                    },
                  },
                  commonMistakes: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        mistake: { type: Type.STRING },
                        fix: { type: Type.STRING },
                      },
                      required: ["mistake", "fix"],
                    },
                  },
                  practicePrompts: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        question: { type: Type.STRING },
                        modelOutline: { type: Type.STRING },
                      },
                      required: ["question", "modelOutline"],
                    },
                  },
                },
                required: [
                  "title",
                  "overview",
                  "examStrategy",
                  "studyRoadmap",
                  "highYieldConcepts",
                  "commonMistakes",
                  "practicePrompts",
                ],
              },
            },
          })
        );

        const rawJson = (response.text ?? "").trim();
        if (!rawJson) {
          return res.status(502).json({
            error: "No exam preparation guide was returned. Please try again.",
          });
        }

        const examGuideData = JSON.parse(rawJson) as ExamGuidePayload;
        return res.json({
          text: formatExamGuideAsText(examGuideData, cleanSubject, cleanLevel),
          examGuideData,
        });
      }

      if (cleanMode === "roadmap") {
        const requestedWeeks = Number(weeks);
        const cleanWeeks = [4, 6, 8, 12].includes(requestedWeeks) ? requestedWeeks : 6;
        const requestedHours = Number(weeklyHours);
        const cleanHours = [5, 8, 12, 15].includes(requestedHours) ? requestedHours : 8;

        const prompt = `Task: ${MODE_INSTRUCTIONS.roadmap}
Subject: ${cleanSubject}
Education Level: ${cleanLevel}
Total Duration: Exactly ${cleanWeeks} weeks
Weekly Time Budget: Approximately ${cleanHours} hours per week
Student Learning Goal: ${cleanTopic}

Requirements:
- Return an array of EXACTLY ${cleanWeeks} weekly entries numbered 1 through ${cleanWeeks}.
- Keep each week's scope realistic for ${cleanHours} hours of focused study.
- Include 2 to 4 brief prerequisites, 3 to 4 specific sub-topics per week, one concrete practice task, one verifiable milestone, and a final capstone check.`;

        const response = await callWithRetry(() =>
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              systemInstruction,
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  goalSummary: { type: Type.STRING },
                  prerequisites: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  weeks: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        week: { type: Type.INTEGER },
                        theme: { type: Type.STRING },
                        objective: { type: Type.STRING },
                        topics: {
                          type: Type.ARRAY,
                          items: { type: Type.STRING },
                        },
                        practiceTask: { type: Type.STRING },
                        milestone: { type: Type.STRING },
                        estimatedHours: { type: Type.INTEGER },
                      },
                      required: [
                        "week",
                        "theme",
                        "objective",
                        "topics",
                        "practiceTask",
                        "milestone",
                        "estimatedHours",
                      ],
                    },
                  },
                  capstone: { type: Type.STRING },
                },
                required: ["title", "goalSummary", "prerequisites", "weeks", "capstone"],
              },
            },
          })
        );

        const rawJson = (response.text ?? "").trim();
        if (!rawJson) {
          return res.status(502).json({
            error: "No learning roadmap was returned. Please try again.",
          });
        }

        const parsed = JSON.parse(rawJson) as RoadmapPayload;
        const normalizedWeeks = (parsed.weeks || []).map((w, idx) => ({
          week: idx + 1,
          theme: String(w.theme || `Week ${idx + 1}`).trim(),
          objective: String(w.objective || "").trim(),
          topics: Array.isArray(w.topics) ? w.topics.map((t) => String(t).trim()).filter(Boolean) : [],
          practiceTask: String(w.practiceTask || "").trim(),
          milestone: String(w.milestone || "").trim(),
          estimatedHours:
            typeof w.estimatedHours === "number" && w.estimatedHours > 0
              ? Math.round(w.estimatedHours)
              : cleanHours,
        }));

        const roadmapData: RoadmapPayload = {
          title: parsed.title || `${cleanSubject} ${cleanWeeks}-Week Learning Roadmap`,
          goalSummary: parsed.goalSummary || `Structured ${cleanWeeks}-week study plan for ${cleanTopic}.`,
          prerequisites: Array.isArray(parsed.prerequisites) ? parsed.prerequisites : [],
          weeks: normalizedWeeks,
          capstone: String(parsed.capstone || "").trim(),
        };

        return res.json({
          text: formatRoadmapAsText(roadmapData, cleanSubject, cleanLevel),
          roadmapData,
        });
      }

      if (cleanMode === "revision") {
        const prompt = `Task: ${MODE_INSTRUCTIONS.revision}
Subject: ${cleanSubject}
Education Level: ${cleanLevel}
Topic: ${cleanTopic}

Provide 5 to 7 crisp high-yield key points, 5 to 8 essential terms/formulas, and 5 active-recall self-test question/answer pairs.`;

        const response = await callWithRetry(() =>
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              systemInstruction,
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  overview: { type: Type.STRING },
                  keyPoints: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        heading: { type: Type.STRING },
                        detail: { type: Type.STRING },
                      },
                      required: ["heading", "detail"],
                    },
                  },
                  keyTerms: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        term: { type: Type.STRING },
                        definition: { type: Type.STRING },
                      },
                      required: ["term", "definition"],
                    },
                  },
                  recallCards: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        question: { type: Type.STRING },
                        answer: { type: Type.STRING },
                      },
                      required: ["question", "answer"],
                    },
                  },
                },
                required: ["title", "overview", "keyPoints", "keyTerms", "recallCards"],
              },
            },
          })
        );

        const rawJson = (response.text ?? "").trim();
        if (!rawJson) {
          return res.status(502).json({
            error: "No revision sheet was returned. Please try again.",
          });
        }

        const revisionData = JSON.parse(rawJson) as RevisionPayload;
        return res.json({
          text: formatRevisionAsText(revisionData, cleanSubject, cleanLevel),
          revisionData,
        });
      }

      const prompt = `Task: ${MODE_INSTRUCTIONS[cleanMode]}
Subject: ${cleanSubject}
Education Level: ${cleanLevel}

Student Request:
${cleanTopic}`;

      const response = await callWithRetry(() =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction,
          },
        })
      );

      const text = (response.text ?? "").trim();
      if (!text) {
        return res.status(502).json({
          error: "The study assistant returned an empty response. Please try again.",
        });
      }

      return res.json({ text });
    } catch (error: unknown) {
      return handleApiError(error, res);
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI Student Study Buddy listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
