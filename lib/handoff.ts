import { pushText } from "./line";
import { log } from "./log";

const HANDOFF_TRIGGERS = [
  "คุยกับคน",
  "ขอแอดมิน",
  "ขอเจ้าของ",
  "ขอหมอ",
  "ฟ้อง",
  "ร้องเรียน",
  "ไม่พอใจ",
  "แพ้",
  "อาการแพ้",
  "ผลข้างเคียง",
  "ฉุกเฉิน",
  "จอง",
  "นัด",
  "โปร",
];

export function shouldHandoff(message: string): boolean {
  const lower = message.toLowerCase();
  return HANDOFF_TRIGGERS.some((trigger) => lower.includes(trigger.toLowerCase()));
}

export async function notifyAdmin(userId: string, userMessage: string): Promise<void> {
  const adminGroupId = process.env.ADMIN_GROUP_ID;
  if (!adminGroupId) {
    log.warn("handoff.admin_group_not_set");
    return;
  }

  await pushText(
    adminGroupId,
    `🔔 ลูกค้าต้องการคุยกับแอดมิน\n\nUserID: ${userId}\nข้อความ: ${userMessage}\n\nไปคุยที่: https://manager.line.biz/`
  );
}
