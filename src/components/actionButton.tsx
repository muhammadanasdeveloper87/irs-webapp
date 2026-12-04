import React from "react";
import cn from "./cn";

export interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: React.ReactNode;
  children?: React.ReactNode;
  isLoading?: boolean;
  variant?: "primary" | "secondary" | "danger" | "link" | "outline" | "white";
  className?: string;
  icon?: React.ReactNode;
}

export default function ActionButton({
  label,
  children,
  onClick,
  className = "",
  style,
  isLoading,
  disabled,
  type = "button",
  variant = "primary",
  icon,
  ...props
}: ActionButtonProps) {
  const styles: Record<string, string> = {
    primary: "bg-[#1193D3] hover:bg-[#0284c7] text-white shadow-sm shadow-sky-500/20 active:translate-y-0.5",
    secondary: "border border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 shadow-sm active:translate-y-0.5",
    white: "bg-white text-slate-800 hover:bg-slate-50 shadow-sm border border-slate-200/80 active:translate-y-0.5",
    danger: "bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200/60 active:translate-y-0.5",
    outline: "border border-[#0ea5e9] text-[#0ea5e9] hover:bg-sky-50 active:translate-y-0.5",
    link: "bg-transparent text-[#0ea5e9] hover:text-[#0284c7] hover:underline p-0 min-h-0",
  };

  return (
    <button
      {...props}
      type={type}
      style={style}
      onClick={onClick}
      disabled={isLoading || disabled}
      className={cn(
        "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-5 py-2 text-sm font-semibold transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer focus-visible:ring-2 focus-visible:ring-[#0ea5e9] select-none",
        styles[variant] || styles.primary,
        className
      )}
    >
      {isLoading ? (
        <span
          className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
          aria-hidden="true"
        />
      ) : (
        icon && <span className="shrink-0">{icon}</span>
      )}
      {children || label}
    </button>
  );
}
