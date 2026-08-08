export interface FaqEntry {
  question: string;
  answer: string;
  category?: string;
}

const CACHE_TTL_MS = 60_000;

let cache: FaqEntry[] | null = null;
let cachedAt = 0;

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (inQuotes) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells;
}

function parseCsv(csv: string): FaqEntry[] {
  const lines = csv.split(/\r\n|\n|\r/).filter((line) => line.length > 0);
  if (lines.length === 0) return [];

  const header = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const questionIdx = header.findIndex((h) => h === "question" || h === "คำถาม");
  const answerIdx = header.findIndex((h) => h === "answer" || h === "คำตอบ");
  const categoryIdx = header.findIndex((h) => h === "category" || h === "หมวด");

  if (questionIdx === -1 || answerIdx === -1) return [];

  const entries: FaqEntry[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]);
    const question = cells[questionIdx]?.trim();
    const answer = cells[answerIdx]?.trim();
    const category = categoryIdx !== -1 ? cells[categoryIdx]?.trim() : undefined;
    if (question && answer) {
      entries.push({ question, answer, category: category || undefined });
    }
  }
  return entries;
}

export async function getFaqEntries(): Promise<FaqEntry[]> {
  const now = Date.now();
  if (cache && now - cachedAt < CACHE_TTL_MS) {
    return cache;
  }

  const sheetUrl = process.env.SHEET_CSV_URL;
  if (!sheetUrl) {
    throw new Error("SHEET_CSV_URL is not set");
  }

  const res = await fetch(sheetUrl, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to fetch FAQ sheet: ${res.status}`);
  }

  const csv = await res.text();
  const entries = parseCsv(csv);

  cache = entries;
  cachedAt = now;
  return entries;
}

export function getCachedFaqEntries(): FaqEntry[] | null {
  return cache;
}

export function faqEntriesToText(entries: FaqEntry[]): string {
  return entries
    .map((e) => (e.category ? `[${e.category}] Q: ${e.question} / A: ${e.answer}` : `Q: ${e.question} / A: ${e.answer}`))
    .join("\n");
}
