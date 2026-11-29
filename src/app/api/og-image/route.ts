import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { readMediaFile } from "@/server/media/storage";

const width = 1200;
const height = 630;

export async function GET(request: Request) {
  const source = new URL(request.url).searchParams.get("source");
  if (source !== "logo" && (!source || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,190}$/.test(source))) {
    return new Response(null, { status: 404 });
  }

  try {
    const logo = () => readFile(path.join(process.cwd(), "public", "hospital-logo.png"));
    const requested = source === "logo" ? await logo() : await readMediaFile(source).catch(logo);
    let bytes: Uint8Array = requested;

    // A removed or unreadable cover should still produce a shareable image.
    try {
      await sharp(bytes, { failOn: "warning", limitInputPixels: 40_000_000 }).metadata();
    } catch {
      bytes = new Uint8Array(await logo());
    }

    const image = sharp(bytes, { failOn: "warning", limitInputPixels: 40_000_000 }).rotate();
    const info = await image.metadata();
    if (!info.width || !info.height) return new Response(null, { status: 404 });

    const ratio = info.width / info.height;
    const targetRatio = width / height;
    const foreground = await sharp(bytes).rotate().resize(width, height, {
      fit: Math.abs(ratio / targetRatio - 1) < 0.08 ? "cover" : "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
      withoutEnlargement: true,
    }).png().toBuffer();
    const background = await sharp(bytes).rotate().resize(width, height, { fit: "cover" }).blur(35).modulate({ brightness: 0.55 }).png().toBuffer();
    const output = await sharp(background).composite([{ input: foreground, gravity: "centre" }]).resize(width, height).jpeg({ quality: 85 }).toBuffer();
    return new Response(new Uint8Array(output), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
