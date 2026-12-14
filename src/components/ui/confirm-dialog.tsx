"use client";

import { LoaderCircle, Trash2, TriangleAlert } from "lucide-react";
import { useId, useState } from "react";

type ConfirmDialogProps = {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
  variant?: "danger" | "default";
  pending?: boolean;
  pendingLabel?: string;
  layerClassName?: string;
  itemName?: string;
  requireCode?: boolean;
};

export function ConfirmDialog({ title, description, confirmLabel, onConfirm, onClose, variant = "danger", pending = false, pendingLabel = "กำลังตรวจสอบ...", layerClassName, itemName, requireCode = false }: ConfirmDialogProps) {
  const [code] = useState(() => {
    if (!requireCode) return "";
    const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    return Array.from(crypto.getRandomValues(new Uint8Array(6)), (byte) => characters[byte % characters.length]).join("");
  });
  const [typed, setTyped] = useState("");
  const inputId = useId();
  const canConfirm = !pending && (!requireCode || Boolean(code) && typed.trim() === code);
  const titleId = useId();
  const descriptionId = useId();
  const itemInTitle = title.match(/“([^”]+)”/);
  const itemInDescription = description.match(/“([^”]+)”/);
  const heading = itemName ? title : itemInTitle ? title.replace(/\s*“[^”]+”/, "").replace(/\s+([?？])$/, "$1").replace(/\s+ถาวร/, "ถาวร") : title;
  const actionVariant = /^(?:(?:ยืนยัน)?(?:เผยแพร่|บันทึก)|กู้คืน|คืนค่า|เปิดใช้งาน|ปิดใช้งาน|ยกเลิก(?:การ)?เผยแพร่|ปลด|ออกจากอุปกรณ์)/.test(confirmLabel)
    ? "default"
    : /^(ลบ|ย้าย|ทิ้ง|ยกเลิกร่าง|ออกโดยไม่บันทึก|นำออก|ตรวจสอบและลบ)/.test(confirmLabel)
      ? "danger"
      : variant;

  return (
    <div className={`modal-layer${layerClassName ? ` ${layerClassName}` : ""}`} onKeyDown={(event) => { if (event.key === "Escape" && !pending) onClose(); }}>
      <button type="button" className="modal-backdrop" aria-label="ปิดหน้าต่างยืนยัน" onClick={() => { if (!pending) onClose(); }} />
      <div className={`cms-confirm-dialog${requireCode ? " news-purge-dialog" : ""}`} data-variant={actionVariant} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId}>
        <div className="cms-confirm-dialog-icon" aria-hidden="true">{requireCode ? <Trash2 size={30} /> : <TriangleAlert size={30} strokeWidth={2.3} />}</div>
        <h2 id={titleId}>{heading}</h2>
        {(itemName || (itemInTitle && !itemInDescription)) ? <div className="cms-confirm-dialog-item" title={itemName ?? itemInTitle?.[1]}>รายการ: {itemName ?? itemInTitle?.[1]}</div> : null}
        <p id={descriptionId}>{itemInDescription ? <>{description.slice(0, itemInDescription.index)}<span className="cms-confirm-dialog-name" title={itemInDescription[1]}>“{itemInDescription[1]}”</span>{description.slice((itemInDescription.index ?? 0) + itemInDescription[0].length)}</> : description}</p>
        {requireCode ? <>
          <label htmlFor={inputId}>พิมพ์รหัส <strong className="news-purge-code">{code}</strong> เพื่อยืนยัน</label>
          <input id={inputId} autoFocus disabled={pending} value={typed} onChange={(event) => setTyped(event.target.value.toUpperCase())} autoComplete="off" autoCapitalize="characters" maxLength={6} />
        </> : null}
        <div className="cms-confirm-dialog-actions">
          <button type="button" autoFocus={!requireCode} disabled={pending} onClick={onClose}>ยกเลิก</button>
          <button type="button" disabled={!canConfirm} aria-busy={pending} className={actionVariant === "danger" ? "cms-confirm-dialog-danger" : "cms-confirm-dialog-confirm"} onClick={() => { if (canConfirm) onConfirm(); }}>{pending ? <><LoaderCircle className="cms-action-spinner" size={16} aria-hidden="true"/>{pendingLabel}</> : confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
