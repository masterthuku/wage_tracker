// lib/filename.ts

/** "John Doe" -> "john-doe". Safe for file names, with a fallback if empty. */
export function slugify(text: string, fallback = "file"): string {
  const slug = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // drop accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || fallback;
}

/** username_period.pdf, e.g. john-doe_december-2026.pdf */
export function reportFileName(username: string, periodTitle: string): string {
  return `${slugify(username, "user")}_${slugify(periodTitle, "period")}.pdf`;
}