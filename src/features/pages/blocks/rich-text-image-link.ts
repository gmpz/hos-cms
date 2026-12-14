/** Image links are optional attributes in existing rich-text JSON snapshots. */
export function safeImageHref(value: unknown): string | null {
  if (typeof value !== "string" || !value || value.length > 2048 || /[\s\\\u0000-\u001f]/.test(value)) return null;
  if (/^\/(?!\/)/.test(value) || /^#[\w-]{1,191}$/.test(value) || /^#media:[\w-]{1,191}$/.test(value)) return value;
  try {
    return ["http:", "https:", "mailto:", "tel:"].includes(new URL(value).protocol) ? value : null;
  } catch { return null; }
}

export function validRichTextImageLinks(value: unknown): boolean {
  if (Array.isArray(value)) return value.every(validRichTextImageLinks);
  if (!value || typeof value !== "object") return true;
  const record = value as Record<string, unknown>;
  if (record.type === "image" && record.attrs && typeof record.attrs === "object") {
    const href = (record.attrs as Record<string, unknown>).href;
    if (href != null && href !== "" && !safeImageHref(href)) return false;
  }
  return Object.values(record).every(validRichTextImageLinks);
}
