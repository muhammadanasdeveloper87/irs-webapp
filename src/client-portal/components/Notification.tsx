"use client";

import React, { useEffect } from "react";
import { HiXMark, HiCheckCircle, HiExclamationCircle, HiInformationCircle } from "react-icons/hi2";

import { useDispatch, useSelector } from "react-redux";
import { uiActions } from "@/src/store/reducers/ui-slice";

export interface NotificationProps {
  status?: "success" | "error" | "info" | "warning";
  title?: string;
  message?: string;
}

export default function Notification({
  status = "info",
  title,
  message,
}: NotificationProps) {

  
  const dispatch = useDispatch();
  const notification = useSelector(
    (state: { ui: { notification: any } }) => state.ui.notification,
  );

  useEffect(() => {
    if (notification) {
      setTimeout(() => {
        dispatch(uiActions.hideNotification());
      }, 3000);
    }
  }, [notification, dispatch]);

  const icons = {
    success: <HiCheckCircle className="size-5 text-emerald-500 shrink-0" />,
    error: <HiExclamationCircle className="size-5 text-rose-500 shrink-0" />,
    warning: <HiExclamationCircle className="size-5 text-amber-500 shrink-0" />,
    info: <HiInformationCircle className="size-5 text-[#0ea5e9] shrink-0" />,
  };

  const borders = {
    success: "border-emerald-200 bg-emerald-50/50",
    error: "border-rose-200 bg-rose-50/50",
    warning: "border-amber-200 bg-amber-50/50",
    info: "border-sky-200 bg-sky-50/50",
  };

  const handleClose = () => {
    dispatch(uiActions.hideNotification());
  }

  return (
    <div
      role={status === "error" ? "alert" : "status"}
      className={`fixed right-4 top-4 z-[100] w-[calc(100%-2rem)] max-w-sm animate-pop-in rounded-2xl border bg-white p-4 shadow-xl ${
        borders[status] || "border-slate-200"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {icons[status]}
          <div>
            {title && (
              <strong className="block text-sm font-semibold text-slate-900">
                {title}
              </strong>
            )}
            {message && <p className="mt-0.5 text-xs text-slate-600">{message}</p>}
          </div>
        </div>
          <button
            type="button"
            aria-label="Close notification"
            onClick={() => handleClose()}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <HiXMark className="size-4" />
          </button>
      </div>
    </div>
  );
}
