import type { JSONContent } from "@tiptap/react";

/** Body content may consist of text, images, or both; excerpt stays text-only. */
export function hasNewsFormContent(node: JSONContent): boolean {
  if (node.type === "text" && Boolean(node.text?.trim())) return true;
  if (node.type === "image" && typeof node.attrs?.src === "string" && /^(\/uploads\/|https?:\/\/)/i.test(node.attrs.src)) return true;
  return node.content?.some(hasNewsFormContent) ?? false;
}
