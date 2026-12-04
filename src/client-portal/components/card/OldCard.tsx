import React from "react";
import cn, { ClassValue } from "../cn";

export interface CardProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  headerAction?: React.ReactNode;
  padding?: string;
  as?: React.ElementType;
}

export default function Card({
  children,
  className = "",
  style,
  onClick,
  title,
  subtitle,
  headerAction,
  padding = "p-6",
  as: Tag = "section",
  ...props
}: CardProps) {
  return (
    <Tag
      {...props}
      onClick={onClick}
      style={style}
      className={cn(
        "rounded-3xl border border-slate-200/80 bg-white shadow-sm transition-all",
        padding,
        className
      )}
    >
      {(title || subtitle || headerAction) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            {title && (
              <h2 className="text-base font-bold text-slate-900">{title}</h2>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
            )}
          </div>
          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>
      )}
      {children}
    </Tag>
  );
}
