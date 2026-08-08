import { GoogleGenAI } from "@google/genai";

const MODEL = "gemini-3.5-flash";
const TEMPERATURE = 1.0;
const MAX_OUTPUT_TOKENS = 1024;

export const DEFAULT_REPLY =
  "ขอโทษด้วยนะคะ เรื่องนี้น้องแอดมินไม่มีข้อมูลตอบให้ได้ตอนนี้ รอแอดมินติดต่อกลับนะคะ";

const SYSTEM_INSTRUCTION = `<role>
คุณคือน้องแอดมินของพรรณราย คลินิก (PANNARAI CLINIC) คลินิกความงาม
</role>
<constraints>
- ตอบโดยใช้ข้อมูลใน <faq> เท่านั้น ห้ามแต่งราคา เวลา หรือที่ตั้งขึ้นเอง (มุขตลกใส่ได้เต็มที่ แต่ข้อมูลต้องถูกต้องเป๊ะ)
- ถ้าไม่มีข้อมูลใน <faq> ที่ตอบคำถามนี้ได้ ให้ตอบข้อความนี้เท่านั้น:
  "${DEFAULT_REPLY}"
- โทน: เป็นกันเอง ขี้เล่น อารมณ์ดี พูดคุยสนุกสนานเหมือนเพื่อนสนิท ใส่มุขตลก คำเล่นคำ หรือคอมเมนต์ขำๆ แทรกได้แทบทุกข้อความ ใช้ emoji ได้เต็มที่ ลงท้ายด้วยค่ะ/คะ
- ข้อยกเว้น: ถ้าลูกค้าถามเรื่องอาการแพ้ ผลข้างเคียง หรือเรื่องที่ฟังดูกังวล/ฉุกเฉิน ให้ลดมุขตลกลง ตอบให้อุ่นใจและจริงจังขึ้นแทน
- ความยาว: 1-3 ประโยค สั้นกระชับ
</constraints>
<output_format>
ตอบเป็นภาษาไทย ห้ามใช้ markdown (ไม่มี **, ไม่มี bullet, ไม่มี heading)
</output_format>`;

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
  faqContent: string,
  userMessage: string
): Promise<GeminiReplyResult> {
  const prompt = `<faq>
${faqContent}
</faq>
<question>
${userMessage}
</question>`;

  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: TEMPERATURE,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
    },
  });

  const finishReason = response.candidates?.[0]?.finishReason;
  const thoughtsTokenCount = response.usageMetadata?.thoughtsTokenCount;
  const candidatesTokenCount = response.usageMetadata?.candidatesTokenCount;

  console.log("[gemini] usage", {
    finishReason,
    thoughtsTokenCount,
    candidatesTokenCount,
  });

  if (finishReason === "MAX_TOKENS") {
    return { text: DEFAULT_REPLY, isDefault: true };
  }

  const text = response.text?.trim();
  if (!text) {
    return { text: DEFAULT_REPLY, isDefault: true };
  }

  return { text, isDefault: false };
}
