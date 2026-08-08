import { messagingApi, validateSignature as lineValidateSignature } from "@line/bot-sdk";

export function verifySignature(body: string, signature: string | null): boolean {
  const channelSecret = process.env.LINE_CHANNEL_SECRET;
  if (!channelSecret || !signature) return false;
  return lineValidateSignature(body, channelSecret, signature);
}

let client: messagingApi.MessagingApiClient | null = null;

export function getLineClient(): messagingApi.MessagingApiClient {
  if (!client) {
    const channelAccessToken = process.env.LINE_CHANNEL_ACCESS_TOKEN;
    if (!channelAccessToken) {
      throw new Error("LINE_CHANNEL_ACCESS_TOKEN is not set");
    }
    client = new messagingApi.MessagingApiClient({ channelAccessToken });
  }
  return client;
}

export async function replyText(replyToken: string, text: string): Promise<void> {
  await getLineClient().replyMessage({
    replyToken,
    messages: [{ type: "text", text }],
  });
}

export async function pushText(to: string, text: string): Promise<void> {
  await getLineClient().pushMessage({
    to,
    messages: [{ type: "text", text }],
  });
}
