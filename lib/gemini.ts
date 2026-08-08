import { GoogleGenAI } from "@google/genai";
import { buildSystemPrompt } from "./prompts";
import { log } from "./log";

const MODEL = "gemini-3.5-flash";
const TEMPERATURE = 1.0;
const MAX_OUTPUT_TOKENS = 1024;

const BOT_NAME = "น้องแอดมิน";
const BUSINESS_NAME = "พรรณราย คลินิก (PANNARAI CLINIC)";
const TONE =
  "เป็นกันเอง ขี้เล่น อารมณ์ดี พูดคุยสนุกสนานเหมือนเพื่อนสนิท ใส่มุขตลก คำเล่นคำ หรือคอมเมนต์ขำๆ แทรกได้แทบทุกข้อความ ใช้ emoji ได้เต็มที่";

export const DEFAULT_REPLY =
  "ขอโทษด้วยนะคะ เรื่องนี้น้องแอดมินไม่มีข้อมูลตอบให้ได้ตอนนี้ รอแอดมินติดต่อกลับนะคะ";

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!client) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not set");
    }
    client = new GoogleGenAI({ apiKey });
  }
  return client;
}

export interface GeminiReplyResult {
  text: string;
  isDefault: boolean;
}

export async function generateReply(
  faqText: string,
  userMessage: string
): Promise<GeminiReplyResult> {
  const startTime = Date.now();

  const systemInstruction = buildSystemPrompt({
    botName: BOT_NAME,
    businessName: BUSINESS_NAME,
    faqText,
    defaultReply: DEFAULT_REPLY,
    tone: TONE,
  });

  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: userMessage,
    config: {
      systemInstruction,
      temperature: TEMPERATURE,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
    },
  });

  const finishReason = response.candidates?.[0]?.finishReason;
  const usage = response.usageMetadata;

  log.info("gemini.reply_generated", {
    latencyMs: Date.now() - startTime,
    inputLength: userMessage.length,
    outputLength: response.text?.length ?? 0,
    finishReason,
    thoughtsTokenCount: usage?.thoughtsTokenCount,
    candidatesTokenCount: usage?.candidatesTokenCount,
  });

  if (finishReason === "MAX_TOKENS") {
    log.warn("gemini.truncated", {
      thoughtsTokenCount: usage?.thoughtsTokenCount,
      candidatesTokenCount: usage?.candidatesTokenCount,
    });
    return { text: DEFAULT_REPLY, isDefault: true };
  }

  const text = response.text?.trim();
  if (!text) {
    return { text: DEFAULT_REPLY, isDefault: true };
  }

  return { text, isDefault: false };
}
