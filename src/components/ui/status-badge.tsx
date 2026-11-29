import { CircleCheck, CircleOff, Clock3, Eye, EyeOff, FilePenLine, LockKeyhole, ShieldAlert, Trash2 } from "lucide-react";
import type { ReactNode } from "react";

export type StatusBadgeStatus = "draft" | "scheduled" | "published" | "unpublished" | "archived" | "active" | "inactive";
const statusMap: Record<StatusBadgeStatus, { label: string; className: string }> = {
  draft: { label: "ฉบับร่าง", className: "draft" }, scheduled: { label: "ตั้งเวลาเผยแพร่", className: "scheduled" },
  published: { label: "เผยแพร่", className: "published" }, unpublished: { label: "ยกเลิกเผยแพร่", className: "inactive" }, archived: { label: "เก็บถาวร", className: "archived" },
  active: { label: "ใช้งาน", className: "active" }, inactive: { label: "ไม่ใช้งาน", className: "inactive" },
};
export function StatusBadge({ status, size = "small" }: { status: StatusBadgeStatus; size?: "small" | "large" }) {
  const value = statusMap[status];
  const icons = { draft: FilePenLine, scheduled: Clock3, published: CircleCheck, unpublished: EyeOff, archived: LockKeyhole, active: CircleCheck, inactive: CircleOff };
  const Icon = icons[status];
  return <span className={`status-text status-text-${value.className} ${size}`}><Icon size={14} aria-hidden="true" />{value.label}</span>;
}

export function TableStatus({ kind, children }: { kind: "active" | "inactive" | "visible" | "hidden" | "trash" | "locked" | "restricted"; children: ReactNode }) {
  const icons = { active: CircleCheck, inactive: CircleOff, visible: Eye, hidden: EyeOff, trash: Trash2, locked: LockKeyhole, restricted: ShieldAlert };
  const Icon = icons[kind];
  return <span className={`status-text status-text-${kind}`}><Icon size={14} aria-hidden="true" />{children}</span>;
}

export function PendingDraftStatus() {
  return <small className="status-text-pending"><FilePenLine size={13} aria-hidden="true" />มีร่างรอเผยแพร่</small>;
}
