"use client";

import { MoreHorizontal } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { listenForDropdownDismissal } from "@/components/ui/dropdown-scroll";

export function PageActionsMenu({ label, open, onOpenChange, children }: {
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const margin = 8;
    const below = Math.max(0, window.innerHeight - rect.bottom - gap - margin);
    const above = Math.max(0, rect.top - gap - margin);
    const height = menu.getBoundingClientRect().height;
    const opensAbove = height > below && above > below;
    menu.style.maxHeight = `${opensAbove ? above : below}px`;
    const bounds = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(margin, Math.min(rect.right - bounds.width, window.innerWidth - bounds.width - margin))}px`;
    menu.style.top = `${opensAbove ? Math.max(margin, rect.top - bounds.height - gap) : rect.bottom + gap}px`;
    menu.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const inside = (target: EventTarget | null) => target instanceof Node && Boolean(menuRef.current?.contains(target) || triggerRef.current?.contains(target));
    const close = () => onOpenChange(false);
    const outside = (event: PointerEvent) => { if (!inside(event.target)) close(); };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        triggerRef.current?.focus({ preventScroll: true });
      }
    };
    const scroll = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
      close();
    };
    const stopDismissal = listenForDropdownDismissal(() => menuRef.current, inside, close);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    document.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", close);
    return () => {
      stopDismissal();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      document.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open, onOpenChange]);

  return <div>
    <button ref={triggerRef} type="button" title="ตัวเลือกเพิ่มเติม" aria-label={`ตัวเลือก ${label}`} aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => onOpenChange(!open)}>
      <MoreHorizontal size={16} />
    </button>
    {open ? createPortal(
      <div ref={menuRef} id={id} className="page-actions-menu" role="group" aria-label={`จัดการ ${label}`}>{children}</div>,
      document.body,
    ) : null}
  </div>;
}
