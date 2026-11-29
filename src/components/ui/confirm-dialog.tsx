"use client";

import { LoaderCircle, TriangleAlert } from "lucide-react";
import { useId } from "react";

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
};

export function ConfirmDialog({ title, description, confirmLabel, onConfirm, onClose, variant = "danger", pending = false, pendingLabel = "กำลังตรวจสอบ...", layerClassName, itemName }: ConfirmDialogProps) {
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
    <div className={`modal-layer${layerClassName ? ` ${layerClassName}` : ""}`} onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
      <button type="button" className="modal-backdrop" aria-label="ปิดหน้าต่างยืนยัน" onClick={onClose} />
      <div className="cms-confirm-dialog" data-variant={actionVariant} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId}>
        <div className="cms-confirm-dialog-icon" aria-hidden="true"><TriangleAlert size={30} strokeWidth={2.3} /></div>
        <h2 id={titleId}>{heading}</h2>
        {(itemName || (itemInTitle && !itemInDescription)) ? <div className="cms-confirm-dialog-item" title={itemName ?? itemInTitle?.[1]}>รายการ: {itemName ?? itemInTitle?.[1]}</div> : null}
        <p id={descriptionId}>{itemInDescription ? <>{description.slice(0, itemInDescription.index)}<span className="cms-confirm-dialog-name" title={itemInDescription[1]}>“{itemInDescription[1]}”</span>{description.slice((itemInDescription.index ?? 0) + itemInDescription[0].length)}</> : description}</p>
        <div className="cms-confirm-dialog-actions">
          <button type="button" autoFocus disabled={pending} onClick={onClose}>ยกเลิก</button>
          <button type="button" disabled={pending} aria-busy={pending} className={actionVariant === "danger" ? "cms-confirm-dialog-danger" : "cms-confirm-dialog-confirm"} onClick={onConfirm}>{pending ? <><LoaderCircle className="cms-action-spinner" size={16} aria-hidden="true"/>{pendingLabel}</> : confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
