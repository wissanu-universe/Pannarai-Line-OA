import { NextRequest, NextResponse } from "next/server";
import { webhook } from "@line/bot-sdk";
import { verifySignature, replyText } from "@/lib/line";
import { getFaqEntries, getCachedFaqEntries, faqEntriesToText } from "@/lib/sheet";
import { generateReply, DEFAULT_REPLY } from "@/lib/gemini";

export const runtime = "nodejs";

function logError(context: Record<string, unknown>, error: unknown) {
  console.error({
    timestamp: new Date().toISOString(),
    errorMessage: error instanceof Error ? error.message : String(error),
    ...context,
  });
}

async function resolveFaqText(eventType: string): Promise<string | null> {
  try {
    const entries = await getFaqEntries();
    return faqEntriesToText(entries);
  } catch (error) {
    const cached = getCachedFaqEntries();
    if (cached) {
      logError({ stage: "sheet_fetch_fallback_to_cache", eventType }, error);
      return faqEntriesToText(cached);
    }
    logError({ stage: "sheet_fetch_no_cache", eventType }, error);
    return null;
  }
}

async function handleMessageEvent(event: webhook.MessageEvent): Promise<void> {
  if (event.message.type !== "text") return;

  const replyToken = event.replyToken;
  if (!replyToken) return;

  const userMessage = event.message.text;

  let replyMessage: string;
  const faqText = await resolveFaqText(event.type);

  if (faqText === null) {
    replyMessage = DEFAULT_REPLY;
  } else {
    try {
      const result = await generateReply(faqText, userMessage);
      replyMessage = result.text;
    } catch (error) {
      logError({ stage: "gemini_call", eventType: event.type }, error);
      replyMessage = DEFAULT_REPLY;
    }
  }

  try {
    await replyText(replyToken, replyMessage);
  } catch (error) {
    logError({ stage: "line_reply", eventType: event.type }, error);
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const body = await req.text();
  const signature = req.headers.get("x-line-signature");

  if (!verifySignature(body, signature)) {
    logError({ stage: "signature_verification" }, new Error("invalid signature"));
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
          logError({ stage: "event_processing", eventType: event.type }, error);
        }
      })
    );
  } catch (error) {
    logError({ stage: "webhook_handler" }, error);
  }

  return NextResponse.json({ status: "ok" }, { status: 200 });
}
