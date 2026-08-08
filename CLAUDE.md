# CLAUDE.md — Pannarai Clinic LINE Bot

## What we're building

LINE Official Account bot for **พรรณราย คลินิก (PANNARAI CLINIC)** — ตอบลูกค้า
24 ชม. ในนาม "คุณน้อง" (เรียกลูกค้าว่า "คุณลูกค้า" เสมอ) โทนขี้เล่น อารมณ์ดี
มีมุขตลกแทรก โดยใช้ Gemini
(`gemini-3.5-flash`) อ่าน FAQ จาก Google Sheet แล้วส่ง reply กลับ LINE พร้อม
Smart Handoff ส่งต่อแอดมินจริงเมื่อเจอเรื่องร้องเรียน อาการแพ้/ผลข้างเคียง
หรือคำขอจอง-เลื่อน-ยกเลิกนัด

## Stack — locked

- Next.js 14 App Router + TypeScript
- `@line/bot-sdk` for LINE Messaging API
- `@google/genai` for Gemini
- Google Sheet CSV public URL for FAQ (รองรับ header ทั้ง `question,answer`
  และ `คำถาม,คำตอบ` — มี `category`/`หมวด` เป็น optional คอลัมน์ที่ 3)
- Vercel for hosting (Hobby tier OK สำหรับ <100k req/เดือน)
- npm (ไม่ใช่ pnpm — ตามที่ตั้ง repo นี้ไว้ตั้งแต่แรก)

## Repo conventions

- `app/api/line-webhook/route.ts` — POST handler (verify signature → handoff check → FAQ → Gemini → reply, retry ตอนส่ง)
- `lib/sheet.ts` — fetch + parse + cache CSV (60 วิ)
- `lib/gemini.ts` — call Gemini พร้อม system prompt จาก `lib/prompts.ts`
- `lib/prompts.ts` — hallucination-guard system prompt builder
- `lib/handoff.ts` — Smart Handoff trigger detection + แจ้งแอดมินกลุ่ม LINE
- `lib/line.ts` — verify signature, LINE client, reply/push helpers
- `lib/log.ts` — structured JSON logging helper

## Env vars (Vercel)

- `LINE_CHANNEL_ACCESS_TOKEN`
- `LINE_CHANNEL_SECRET`
- `GEMINI_API_KEY`
- `SHEET_CSV_URL`
- `ADMIN_GROUP_ID` (Smart Handoff target · optional — ยังไม่ตั้ง ณ ตอนนี้)

## Don'ts

- ❌ Hardcode any token/key — use env vars
- ❌ Skip signature verification — security risk
- ❌ Skip timeout on Gemini calls — webhook must reply within 10s (LINE reply token หมดอายุ ~30 วิ)
- ❌ Cache FAQ for >60s — owner edits Sheet should reflect quickly
- ❌ Log full LINE message content — PII risk · log only metadata (userId, latency, length). ข้อความเต็มส่งเข้ากลุ่มแอดมิน (Smart Handoff) เท่านั้น ไม่ใช่ log
- ❌ ให้บอทวินิจฉัยอาการ แนะนำการรักษา หรือรับประกันผล — ต้อง handoff ให้คนจริงเสมอ
- ❌ อย่าลบมุขตลก/โทนขี้เล่นออกจาก system prompt โดยไม่ถามก่อน — เป็น brand voice ที่ตั้งใจเลือกไว้ แต่ต้องคงข้อยกเว้นเรื่องอาการแพ้/ฉุกเฉินไว้เสมอ (ลดมุข ตอบจริงจังขึ้น)
