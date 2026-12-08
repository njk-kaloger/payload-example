import type { DayOfWeek, OpeningHoursInput } from "./json-ld";

/*
 * The words a page gives search engines, worked out the same way by the site's `<head>` and the
 * admin's preview, so the preview shows what is published rather than an approximation. Nothing
 * here imports Payload or React; the admin bundle and the server both use it.
 */

/** What Google shows before it cuts a result: roughly 60 characters of title, 160 of description. */
export const SEO_LENGTHS = {
  title: { ideal: 60, max: 70 },
  description: { ideal: 160, max: 200, min: 70 },
} as const;

/**
 * The `<title>`. An editor's SEO title is used exactly as written, because they wrote the whole
 * thing; otherwise the record's own title is followed by the site's name, "Contact us |
 * Example". A title that is already the site's name is not repeated.
 */
export function composeTitle({
  seoTitle,
  title,
  siteName,
  suffix,
  separator = " | ",
}: {
  seoTitle?: string | null;
  title?: string | null;
  siteName: string;
  /** Added after the title: "Page 2". */
  suffix?: string;
  separator?: string;
}): string {
  const withSuffix = (text: string) => (suffix ? `${text} – ${suffix}` : text);
  if (seoTitle?.trim()) return withSuffix(seoTitle.trim());
  const own = title?.trim();
  if (!own || own === siteName) return withSuffix(siteName);
  return `${withSuffix(own)}${separator}${siteName}`;
}

/** Whitespace collapsed, so a textarea's line breaks read as spaces. */
export const plainText = (text: string | null | undefined) =>
  (text ?? "").replace(/\s+/g, " ").trim();

/**
 * The meta description: the first value given that has words in it, shortened at a word to
 * `max` characters with an ellipsis. Search engines rewrite a description that is too long
 * anyway; shortening it here keeps the sentence the editor would recognise.
 */
export function pickDescription(
  candidates: (string | null | undefined)[],
  max: number = SEO_LENGTHS.description.max,
): string | undefined {
  const text = candidates.map(plainText).find(Boolean);
  if (!text) return undefined;
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.–-]+$/, "")}…`;
}

type LexicalNode = {
  type?: string;
  text?: string;
  children?: LexicalNode[];
};

const BLOCK_TYPES = new Set([
  "paragraph",
  "heading",
  "listitem",
  "quote",
  "list",
]);

/**
 * The words of a Lexical rich-text value, paragraphs separated by a space — for a meta
 * description or an FAQ answer, never for display. `null` for an empty or missing value.
 */
export function lexicalPlainText(value: unknown): string | null {
  const root = (value as { root?: LexicalNode } | null | undefined)?.root;
  if (!root) return null;
  const parts: string[] = [];
  const walk = (node: LexicalNode) => {
    if (typeof node.text === "string") parts.push(node.text);
    if (node.type === "linebreak") parts.push(" ");
    for (const child of node.children ?? []) walk(child);
    if (node.type && BLOCK_TYPES.has(node.type)) parts.push(" ");
  };
  walk(root);
  return plainText(parts.join("")) || null;
}

const DAYS: DayOfWeek[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

function dayOf(word: string): DayOfWeek | null {
  const key = word.trim().toLowerCase().replace(/\.$/, "");
  if (key.length < 3) return null;
  return DAYS.find((day) => day.toLowerCase().startsWith(key)) ?? null;
}

/** "Mon–Fri", "Monday to Friday", "Sat & Sun", "Saturday": the days, or `null`. */
export function parseDays(text: string): DayOfWeek[] | null {
  const days = new Set<DayOfWeek>();
  for (const part of text.split(/\s*(?:,|&|\band\b)\s*/i)) {
    if (!part.trim()) continue;
    const range = part.split(/\s*(?:–|—|-|\bto\b)\s*/i);
    if (range.length === 2) {
      const from = dayOf(range[0]);
      const to = dayOf(range[1]);
      if (!from || !to) return null;
      const start = DAYS.indexOf(from);
      const end = DAYS.indexOf(to);
      for (let i = start; ; i = (i + 1) % 7) {
        days.add(DAYS[i]);
        if (i === end) break;
      }
    } else if (range.length === 1) {
      const day = dayOf(range[0]);
      if (!day) return null;
      days.add(day);
    } else {
      return null;
    }
  }
  return days.size ? DAYS.filter((day) => days.has(day)) : null;
}

/** "8:30am", "5pm", "17:00", "noon": 24-hour "HH:MM", or `null`. */
export function parseTime(text: string): string | null {
  const word = text.trim().toLowerCase().replace(/\s+/g, "").replace(/\./g, "");
  if (word === "noon" || word === "midday") return "12:00";
  if (word === "midnight") return "00:00";
  const match = /^(\d{1,2})(?::(\d{2}))?(am|pm)?$/.exec(word);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? "0");
  const meridiem = match[3];
  if (minutes > 59) return null;
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === "pm" && hours !== 12) hours += 12;
    if (meridiem === "am" && hours === 12) hours = 0;
  } else if (!match[2] || hours > 23) {
    // A bare "8" could be morning or evening.
    return null;
  }
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/**
 * One row of opening hours, as an editor writes them — days "Mon–Fri", time "8:30am – 5pm" —
 * or `null` when either part cannot be read for certain ("Closed", "By appointment", "8 – 5").
 * A row that cannot be read is left out of the structured data, never guessed at.
 */
export function parseOpeningHours(
  days: string | null | undefined,
  time: string | null | undefined,
): OpeningHoursInput | null {
  if (!days || !time) return null;
  const dayOfWeek = parseDays(days);
  const times = time.split(/\s*(?:–|—|-|\bto\b)\s*/i);
  if (!dayOfWeek || times.length !== 2) return null;
  const opens = parseTime(times[0]);
  const closes = parseTime(times[1]);
  if (!opens || !closes) return null;
  return { dayOfWeek, opens, closes };
}
