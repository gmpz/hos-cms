import { redirect } from "next/navigation";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { loginAction } from "@/features/auth/actions";
import { BrandedAuthShell } from "@/features/auth/components/branded-auth-shell";
import { LoginPasswordField } from "@/features/auth/components/login-password-field";
import { currentUser } from "@/server/auth/session";
import { changePasswordPath, safeReturnTo } from "@/features/auth/return-to";
import { getPageAccess } from "@/server/pages/access";
import { getUnitAccessBySlug } from "@/server/units/repository";

export const instant = false;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; returnTo?: string }> }) {
  const query = await searchParams;
  const returnTo = safeReturnTo(query.returnTo);
  const user = await currentUser();
  if (user) redirect(user.mustChangePassword ? changePasswordPath(returnTo) : returnTo);
  const pathname = new URL(returnTo, "http://localhost").pathname;
  const unitSlug = /^\/units\/([^/]+)$/.exec(pathname)?.[1];
  let decodedUnitSlug: string | null = null;
  if (unitSlug) {
    try { decodedUnitSlug = decodeURIComponent(unitSlug); } catch { /* Invalid URL segment has no matching unit. */ }
  }
  const accessLevel = decodedUnitSlug
    ? await getUnitAccessBySlug(decodedUnitSlug)
    : pathname !== "/" && !pathname.startsWith("/admin")
      ? await getPageAccess(pathname.slice(1))
      : "PUBLIC";
  const description = accessLevel === "AUTHENTICATED"
    ? "หน้านี้ต้องเข้าสู่ระบบก่อนจึงจะเปิดดูได้"
    : accessLevel === "CUSTOM"
      ? "กรุณาเข้าสู่ระบบเพื่อตรวจสอบสิทธิ์เข้าถึงหน้านี้"
      : "";
  const message = query.error === "session-expired" ? "เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง" : query.error === "otp-attempts" ? "กรอกรหัสยืนยันครบ 5 ครั้งแล้ว กรุณาเริ่มเข้าสู่ระบบใหม่" : query.error === "invalid" ? "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง หรือบัญชีถูกระงับชั่วคราว" : query.error === "unavailable" ? "ยังเชื่อมต่อระบบสมาชิกไม่ได้ กรุณาติดต่อผู้ดูแลระบบ" : null;
  return <BrandedAuthShell eyebrow="ระบบสำหรับบุคลากร" title="เข้าสู่ระบบ" description="">
      {description && !message ? <div className="login-access-notice" role="status"><LockKeyhole size={20} aria-hidden="true"/><p>{description}</p></div> : null}
      {message ? <div className="login-error" role="alert">{message}</div> : null}
      <form action={loginAction}>
        <input type="hidden" name="returnTo" value={returnTo}/>
        <label><span>ชื่อผู้ใช้</span><input name="username" autoComplete="username" required autoFocus/></label>
        <LoginPasswordField />
        <button type="submit">เข้าสู่ระบบ</button>
      </form>
      <Link href="/">← กลับหน้าเว็บไซต์</Link>
  </BrandedAuthShell>;
}
