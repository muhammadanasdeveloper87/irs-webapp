"use client";

import React, { useEffect, useRef } from "react";
import Card from "../card/OldCard";
import HeadingTitle from "../headingTitle/headingTitle";
import ActionButton from "../actionButton";

export interface ModalButtonProps {
  children: React.ReactNode;
  open: boolean;
  setOpen: (open: boolean) => void;
  tooltip?: string;
  title?: string;
  img?: string;
  type?: "button" | "icon";
  trigger?: React.ReactNode;
  triggerLabel?: string;
  maxWidth?: string;
  className?: string;
}

export default function ModalButton({
  children,
  open,
  setOpen,
  tooltip = "Modal",
  title,
  img,
  type = "button",
  trigger,
  triggerLabel,
  maxWidth = "max-w-xl",
  className = "",
}: ModalButtonProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const displayTitle = title || tooltip;

  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;

    const priorElement = document.activeElement as HTMLElement | null;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
      if (e.key === "Tab" && panelRef.current) {
        const focusable = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    const initialFocus = panelRef.current?.querySelector<HTMLElement>(
      "input, select, textarea, button"
    );
    initialFocus?.focus();

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      priorElement?.focus?.();
    };
  }, [open, setOpen]);

  const defaultTrigger =
    type === "icon" ? (
      <button
        type="button"
        title={displayTitle}
        onClick={() => setOpen(true)}
        className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
      >
        {img && <img src={img} alt="" className="size-5 object-contain" />}
      </button>
    ) : (
      <ActionButton
        label={triggerLabel || displayTitle}
        onClick={() => setOpen(true)}
      />
    );

  return (
    <>
      {trigger ? (
        <div onClick={() => setOpen(true)} className="inline-block cursor-pointer">
          {trigger}
        </div>
      ) : (
        defaultTrigger
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto animate-fade-in"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
          aria-modal="true"
          role="dialog"
        >
          <div
            ref={panelRef}
            className={`w-full ${maxWidth} animate-pop-in my-8 ${className}`}
          >
            <Card className="max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 sm:p-7">
              <HeadingTitle
                title={displayTitle}
                handleClose={close}
                className="mb-4"
              />
              <div className="text-slate-700">{children}</div>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
