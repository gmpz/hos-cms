import "server-only";

import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { defaultTheme, type SiteSettings, type ThemeTokens } from "@/features/site-settings/types";
import { defaultSiteSettings } from "@/features/site-settings/demo/storage";
import { isGoogleMapsUrl } from "@/features/site-settings/map-url";
import { isSocialUrl, type SocialNetwork } from "@/features/site-settings/social-url";
import { prisma } from "@/server/database/prisma";

export class SiteSettingsInputError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

const themeKeys = ["primary", "secondary", "accent", "emergency", "background", "text"] as const;
const colorPattern = /^#[0-9A-F]{6}$/;

function parseTheme(value: unknown): ThemeTokens {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new SiteSettingsInputError("ชุดสีเว็บไซต์ไม่ถูกต้อง");
  const source = value as Record<string, unknown>;
  const theme = Object.fromEntries(themeKeys.map((key) => [key, typeof source[key] === "string" ? source[key].toUpperCase() : ""])) as unknown as ThemeTokens;
  if (themeKeys.some((key) => !colorPattern.test(theme[key]))) throw new SiteSettingsInputError("รหัสสีต้องอยู่ในรูปแบบ #RRGGBB");
  if (contrast(theme.text, theme.background) < 4.5) throw new SiteSettingsInputError("สีข้อความและสีพื้นหลังมีความต่างไม่เพียงพอ กรุณาเลือกสีที่อ่านง่ายขึ้น");
  return theme;
}

function luminance(hex: string) {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255).map((value) => value <= .03928 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
}

function contrast(left: string, right: string) {
  const values = [luminance(left), luminance(right)].sort((a, b) => b - a);
  return (values[0] + .05) / (values[1] + .05);
}

function parseInput(value: unknown): SiteSettings {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new SiteSettingsInputError("ข้อมูลเว็บไซต์ไม่ถูกต้อง");
  const input = value as Record<string, unknown>;
  const text = (key: string, max: number, required = false) => {
    const result = typeof input[key] === "string" ? input[key].trim() : "";
    if ((required && !result) || result.length > max) throw new SiteSettingsInputError(`ข้อมูล ${key} ไม่ถูกต้อง`);
    return result;
  };
  const legacyVisitTotal = input.legacyVisitTotal;
  if (typeof legacyVisitTotal !== "number" || !Number.isInteger(legacyVisitTotal) || legacyVisitTotal < 0 || legacyVisitTotal > 4294967295) throw new SiteSettingsInputError("ยอดเว็บเก่าต้องเป็นจำนวนเต็มตั้งแต่ 0 ถึง 4,294,967,295");
  const legacyVisitCutoff = text("legacyVisitCutoff", 10);
  if ((legacyVisitTotal > 0 && !legacyVisitCutoff) || (legacyVisitCutoff && (!/^\d{4}-\d{2}-\d{2}$/.test(legacyVisitCutoff) || legacyVisitCutoff < "1000-01-01" || !Number.isFinite(Date.parse(legacyVisitCutoff)) || new Date(legacyVisitCutoff).toISOString().slice(0, 10) !== legacyVisitCutoff))) throw new SiteSettingsInputError("กรุณาระบุวันที่ตัดยอดเว็บเก่าให้ถูกต้อง");
  const legacyVisitNote = text("legacyVisitNote", 500);
  const revision = input.revision;
  if (!Number.isInteger(revision) || Number(revision) < 1) throw new SiteSettingsInputError("revision ไม่ถูกต้อง");
  const email = text("email", 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new SiteSettingsInputError("อีเมลไม่ถูกต้อง");
  const mapUrl = text("mapUrl", 2048);
  if (mapUrl && !isGoogleMapsUrl(mapUrl)) throw new SiteSettingsInputError("กรุณาใส่ลิงก์ HTTPS จาก Google Maps ให้ถูกต้อง");
  const socialUrl = (key: "facebookUrl" | "youtubeUrl" | "lineUrl", network: SocialNetwork, label: string) => {
    const url = text(key, 2048);
    if (url && !isSocialUrl(url, network)) throw new SiteSettingsInputError(`กรุณาใส่ลิงก์ HTTPS ของ${label}ให้ถูกต้อง`);
    return url;
  };
  const facebookUrl = socialUrl("facebookUrl", "facebook", "Facebook");
  const youtubeUrl = socialUrl("youtubeUrl", "youtube", "YouTube");
  const lineUrl = socialUrl("lineUrl", "line", "LINE");
  const logoMediaId = typeof input.logoMediaId === "string" && input.logoMediaId ? input.logoMediaId : null;
  const logoFocusX = Number(input.logoFocusX);
  const logoFocusY = Number(input.logoFocusY);
  const logoZoom = Number(input.logoZoom);
  if (!Number.isInteger(logoFocusX) || logoFocusX < 0 || logoFocusX > 100 || !Number.isInteger(logoFocusY) || logoFocusY < 0 || logoFocusY > 100 || !Number.isInteger(logoZoom) || logoZoom < 100 || logoZoom > 300) throw new SiteSettingsInputError("ตำแหน่งหรือขนาดโลโก้ไม่ถูกต้อง");
  const homepageId = typeof input.homepageId === "string" && input.homepageId ? input.homepageId : null;
  return { id: "site", legacyVisitTotal, legacyVisitCutoff, legacyVisitNote, name: text("name", 160, true), englishName: text("englishName", 160), logoMediaId, logoFocusX, logoFocusY, logoZoom, homepageId, address: text("address", 2000), mapUrl, facebookUrl, youtubeUrl, lineUrl, phone: text("phone", 40), email, theme: parseTheme(input.theme), revision: Number(revision) };
}

function toDto(row: { legacyVisitTotal: number; legacyVisitCutoff: Date | null; legacyVisitNote: string; name: string; englishName: string; logoMediaId: string | null; logoFocusX: number; logoFocusY: number; logoZoom: number; homepageId: string | null; address: string; mapUrl: string; facebookUrl: string; youtubeUrl: string; lineUrl: string; phone: string; email: string; theme: Prisma.JsonValue; revision: number }): SiteSettings {
  let theme: ThemeTokens;
  try { theme = parseTheme(row.theme); } catch { theme = defaultTheme; }
  return { id: "site", legacyVisitTotal: row.legacyVisitTotal, legacyVisitCutoff: row.legacyVisitCutoff?.toISOString().slice(0, 10) ?? "", legacyVisitNote: row.legacyVisitNote, name: row.name, englishName: row.englishName, logoMediaId: row.logoMediaId, logoFocusX: row.logoFocusX, logoFocusY: row.logoFocusY, logoZoom: row.logoZoom, homepageId: row.homepageId, address: row.address, mapUrl: row.mapUrl, facebookUrl: row.facebookUrl, youtubeUrl: row.youtubeUrl, lineUrl: row.lineUrl, phone: row.phone, email: row.email, theme, revision: row.revision };
}

export async function getSiteSettings(): Promise<SiteSettings> {
  const row = await prisma.siteSettings.findUnique({ where: { id: 1 } });
  if (!row) return defaultSiteSettings;
  return toDto(row);
}

export async function updateSiteSettings(value: unknown, actorId: string): Promise<SiteSettings> {
  const input = parseInput(value);
  const legacyData = { legacyVisitTotal: input.legacyVisitTotal, legacyVisitCutoff: input.legacyVisitCutoff ? new Date(`${input.legacyVisitCutoff}T00:00:00.000Z`) : null, legacyVisitNote: input.legacyVisitNote };
  return prisma.$transaction(async (tx) => {
    if (input.logoMediaId && await tx.mediaAsset.count({ where: { id: input.logoMediaId, kind: "IMAGE" } }) !== 1) throw new SiteSettingsInputError("ไม่พบโลโก้ที่เลือก");
    if (input.homepageId && await tx.cmsPage.count({ where: { id: input.homepageId, deletedAt: null } }) !== 1) throw new SiteSettingsInputError("ไม่พบหน้าแรกที่เลือก");
    const existing = await tx.siteSettings.findUnique({ where: { id: 1 }, select: { revision: true, legacyVisitTotal: true, legacyVisitCutoff: true, legacyVisitNote: true } });
    if (!existing) {
      if (input.revision !== defaultSiteSettings.revision) throw new SiteSettingsInputError("ข้อมูลถูกแก้ไขจากอีกหน้าต่าง กรุณาโหลดหน้าใหม่", 409);
      const row = await tx.siteSettings.create({ data: {
        ...legacyData, id: 1, name: input.name, englishName: input.englishName, logoMediaId: input.logoMediaId,
        logoFocusX: input.logoFocusX, logoFocusY: input.logoFocusY, logoZoom: input.logoZoom,
        homepageId: input.homepageId, address: input.address, mapUrl: input.mapUrl,
        facebookUrl: input.facebookUrl, youtubeUrl: input.youtubeUrl, lineUrl: input.lineUrl,
        phone: input.phone, email: input.email, theme: input.theme as unknown as Prisma.InputJsonObject,
        revision: input.revision + 1,
      } });
      await tx.auditLog.create({ data: { id: randomUUID(), actorId, action: "site-settings.update", entityType: "site-settings", entityId: "site", summary: `สร้างข้อมูลและธีมเว็บไซต์ · ยอดเว็บเก่า 0 → ${input.legacyVisitTotal} · วันที่ตัดยอด ${input.legacyVisitCutoff || "—"}` } });
      return toDto(row);
    }
    const updated = await tx.siteSettings.updateMany({ where: { id: 1, revision: input.revision }, data: {
      ...legacyData, name: input.name, englishName: input.englishName, logoMediaId: input.logoMediaId, logoFocusX: input.logoFocusX, logoFocusY: input.logoFocusY, logoZoom: input.logoZoom, homepageId: input.homepageId,
      address: input.address, mapUrl: input.mapUrl, facebookUrl: input.facebookUrl, youtubeUrl: input.youtubeUrl, lineUrl: input.lineUrl, phone: input.phone, email: input.email, theme: input.theme as unknown as Prisma.InputJsonObject,
      revision: { increment: 1 },
    } });
    if (updated.count !== 1) throw new SiteSettingsInputError("ข้อมูลถูกแก้ไขจากอีกหน้าต่าง กรุณาโหลดหน้าใหม่", 409);
    await tx.auditLog.create({ data: { id: randomUUID(), actorId, action: "site-settings.update", entityType: "site-settings", entityId: "site", summary: existing.legacyVisitTotal !== input.legacyVisitTotal || existing.legacyVisitCutoff?.toISOString().slice(0, 10) !== (input.legacyVisitCutoff || undefined) || existing.legacyVisitNote !== input.legacyVisitNote ? `แก้ไขสถิติเข้าชมเว็บเดิม: ${existing.legacyVisitTotal} → ${input.legacyVisitTotal} · วันที่ตัดยอด ${existing.legacyVisitCutoff?.toISOString().slice(0, 10) || "—"} → ${input.legacyVisitCutoff || "—"} · บันทึกหมายเหตุประกอบยอด` : "แก้ไขข้อมูลและธีมเว็บไซต์" } });
    const row = await tx.siteSettings.findUniqueOrThrow({ where: { id: 1 } });
    return toDto(row);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
