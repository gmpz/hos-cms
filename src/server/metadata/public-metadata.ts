import "server-only";
import type { Metadata } from "next";
import { headers } from "next/headers";
import type { DemoPage } from "@/features/pages/demo/model";

const siteName = "โรงพยาบาลคลองหลวง";
const defaultDescription = "ข่าวสาร กิจกรรม และข้อมูลบริการจากโรงพยาบาลคลองหลวง";

async function publicOrigin(): Promise<string> {
  const configured = process.env.SITE_URL?.trim();
  if (configured) {
    try { return new URL(configured).origin; } catch { /* Fall back to the request host. */ }
  }
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") === "https" || (!host.startsWith("localhost") && !host.startsWith("127.0.0.1")) ? "https" : "http";
  return new URL(`${protocol}://${host}`).origin;
}

export async function publicMetadata({ path, title, description, imageUrl, article = false }: {
  path: string;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  article?: boolean;
}): Promise<Metadata> {
  const origin = await publicOrigin();
  const url = new URL(path, origin).toString();
  const uploadedFile = imageUrl?.startsWith("/uploads/") ? imageUrl.slice("/uploads/".length) : null;
  const imagePath = uploadedFile
    ? `/api/og-image?source=${encodeURIComponent(decodeURIComponent(uploadedFile))}`
    : "/api/og-image?source=logo";
  const image = new URL(imagePath, origin).toString();
  const summary = description?.replace(/\s+/g, " ").trim().slice(0, 240) || defaultDescription;
  const fullTitle = title === siteName ? siteName : `${title} | ${siteName}`;
  return {
    title: fullTitle,
    description: summary,
    alternates: { canonical: url },
    openGraph: { type: article ? "article" : "website", locale: "th_TH", siteName, url, title: fullTitle, description: summary, images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title: fullTitle, description: summary, images: [image] },
  };
}

export function pagePreview(page: DemoPage): { title: string; description: string | null; imageId: string | null } {
  const header = page.header.mode === "custom" ? page.header : null;
  return {
    title: header?.title.trim() || page.title,
    description: header?.description.trim() || null,
    imageId: header?.imageId || null,
  };
}

export const privatePageMetadata: Metadata = { robots: { index: false, follow: false }, title: siteName };
