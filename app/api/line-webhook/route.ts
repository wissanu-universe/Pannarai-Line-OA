import { NextRequest, NextResponse } from "next/server";
import { webhook } from "@line/bot-sdk";
import { verifySignature, replyText } from "@/lib/line";
import { getFaqEntries, getCachedFaqEntries, faqEntriesToText } from "@/lib/sheet";
import { generateReply, DEFAULT_REPLY } from "@/lib/gemini";
import { shouldHandoff, notifyAdmin } from "@/lib/handoff";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const maxDuration = 30;

const GEMINI_TIMEOUT_MS = 8000;
const REPLY_RETRY_ATTEMPTS = 3;
const HANDOFF_REPLY = "ขอแอดมินติดต่อกลับนะคะ 🙏";

function errMsg(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function resolveFaqText(eventType: string): Promise<string | null> {
  try {
    const entries = await getFaqEntries();
    return faqEntriesToText(entries);
  } catch (error) {
    const cached = getCachedFaqEntries();
    if (cached) {
      log.warn("sheet.fetch_failed_fallback_cache", { eventType, error: errMsg(error) });
      return faqEntriesToText(cached);
    }
    log.error("sheet.fetch_failed_no_cache", { eventType, error: errMsg(error) });
    return null;
  }
}

async function replyWithRetry(
  replyToken: string,
  text: string,
  attempts: number = REPLY_RETRY_ATTEMPTS
): Promise<void> {
  for (let i = 0; i < attempts; i++) {
    try {
      await replyText(replyToken, text);
      return;
    } catch (error) {
      if (i === attempts - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 300 * (i + 1)));
    }
  }
}

async function handleMessageEvent(event: webhook.MessageEvent): Promise<void> {
  if (event.message.type !== "text") return;

  const replyToken = event.replyToken;
  if (!replyToken) return;

  const userMessage = event.message.text;
  const userId = event.source?.type === "user" ? event.source.userId ?? "unknown" : "unknown";
  const startTime = Date.now();

  try {
    if (shouldHandoff(userMessage)) {
      await notifyAdmin(userId, userMessage).catch((error) =>
        log.error("handoff.notify_failed", { userId, error: errMsg(error) })
      );
      await replyWithRetry(replyToken, HANDOFF_REPLY);
      log.info("handoff.routed", { userId, latencyMs: Date.now() - startTime });
      return;
    }

    const faqText = await resolveFaqText(event.type);

    let replyMessage: string;
    if (faqText === null) {
      replyMessage = DEFAULT_REPLY;
    } else {
      replyMessage = await Promise.race([
        generateReply(faqText, userMessage).then((result) => result.text),
        new Promise<string>((_, reject) =>
          setTimeout(() => reject(new Error("gemini_timeout")), GEMINI_TIMEOUT_MS)
        ),
      ]).catch((error) => {
        log.error("gemini.failed", { userId, error: errMsg(error) });
        return DEFAULT_REPLY;
      });
    }

    await replyWithRetry(replyToken, replyMessage);
    log.info("reply.sent", {
      userId,
      latencyMs: Date.now() - startTime,
      replyLength: replyMessage.length,
    });
  } catch (error) {
    log.error("webhook.event_error", { userId, error: errMsg(error) });
    try {
      await replyText(replyToken, DEFAULT_REPLY);
    } catch {
      // replyToken may have expired — nothing more we can do
    }
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const body = await req.text();
  const signature = req.headers.get("x-line-signature");

  if (!verifySignature(body, signature)) {
    log.warn("webhook.invalid_signature");
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  try {
    const payload = JSON.parse(body) as webhook.CallbackRequest;
    const events = payload.events ?? [];

    await Promise.all(
      events.map(async (event) => {
        try {
          if (event.type === "message") {
            await handleMessageEvent(event);
          }
        } catch (error) {
          log.error("webhook.event_processing_failed", {
            eventType: event.type,
            error: errMsg(error),
          });
        }
      })
    );
  } catch (error) {
    log.error("webhook.parse_failed", { error: errMsg(error) });
  }

  return NextResponse.json({ status: "ok" }, { status: 200 });
}
