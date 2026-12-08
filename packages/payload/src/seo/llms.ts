/*
 * `/llms.txt`, the proposed convention from llmstxt.org: a Markdown file that tells an AI tool
 * what a site is and where its main pages are. A heading with the site's name, a one-paragraph
 * summary as a quote, optional notes, then sections of links, each with a short description. A
 * section headed "Optional" is the convention's way of saying "skip this if short of room".
 *
 * It is not a standard and search engines do not read it; some AI assistants do. So it is kept
 * small and chosen, never every page.
 */

export type LlmsLink = {
  title: string;
  url: string;
  description?: string | null;
};

export type LlmsSection = {
  heading: string;
  links?: LlmsLink[];
  /** Plain lines under the heading, such as phone numbers. */
  lines?: string[];
};

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** Brackets would end a Markdown link's text early. */
const linkText = (text: string) => oneLine(text).replace(/([[\]])/g, "\\$1");

export function llmsTxt({
  name,
  summary,
  notes,
  sections,
}: {
  name: string;
  summary?: string | null;
  notes?: string | null;
  sections: LlmsSection[];
}): string {
  const out = [`# ${oneLine(name)}`];
  if (summary?.trim()) out.push(`> ${oneLine(summary)}`);
  if (notes?.trim()) out.push(notes.trim());
  for (const section of sections) {
    const links = (section.links ?? []).map((link) => {
      const description = link.description ? oneLine(link.description) : "";
      return `- [${linkText(link.title)}](${link.url})${description ? `: ${description}` : ""}`;
    });
    const lines = (section.lines ?? []).map((line) => `- ${oneLine(line)}`);
    if (links.length + lines.length === 0) continue;
    out.push(`## ${oneLine(section.heading)}`, [...links, ...lines].join("\n"));
  }
  return `${out.join("\n\n")}\n`;
}
