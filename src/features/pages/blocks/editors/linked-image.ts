import Image from "@tiptap/extension-image";
import { safeImageHref } from "../rich-text-image-link";

export const LinkedImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      href: {
        default: null,
        parseHTML: (element) => safeImageHref(element.closest("a")?.getAttribute("href") ?? element.getAttribute("data-href")),
        renderHTML: (attributes) => safeImageHref(attributes.href) ? { "data-href": attributes.href } : {},
      },
    };
  },
});

