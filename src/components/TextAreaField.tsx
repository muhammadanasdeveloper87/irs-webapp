"use client";

import React from "react";
import { Controller, Control, FieldError, RegisterOptions } from "react-hook-form";

export interface TextAreaFieldProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: React.ReactNode;
  fieldName: string;
  control: Control<any>;
  rules?: RegisterOptions;
  error?: FieldError | { message?: string };
  disabled?: boolean;
  rows?: number;
  className?: string;
  placeholder?: string;
  variant?: "light" | "dark";
}

export default function TextAreaField({
  label,
  fieldName,
  control,
  rules,
  error,
  disabled,
  rows = 3,
  className = "",
  placeholder,
  variant = "light",
  ...rest
}: TextAreaFieldProps) {
  const isDark = variant === "dark";

  return (
    <Controller
      name={fieldName}
      control={control}
      rules={rules}
      render={({ field }) => {
        const isInvalid = Boolean(error);
        return (
          <div className={className}>
            {label && (
              <label
                htmlFor={fieldName}
                className={`mb-1.5 block text-xs font-semibold ${
                  isDark ? "text-slate-300" : "text-slate-700"
                }`}
              >
                {label}
                {rules?.required && (
                  <span className="ml-1 text-rose-500">*</span>
                )}
              </label>
            )}

            <textarea
              {...field}
              {...rest}
              id={fieldName}
              rows={rows}
              disabled={disabled}
              placeholder={placeholder}
              value={field.value ?? ""}
              aria-invalid={isInvalid}
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm transition-colors duration-150 outline-none focus:ring-2 focus:ring-[#0ea5e9]/20 resize-y ${
                isDark
                  ? "border-slate-700 bg-slate-900/90 text-white placeholder:text-slate-500 focus:border-[#0ea5e9]"
                  : "border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:border-[#0ea5e9]"
              } ${isInvalid ? "border-rose-500 focus:border-rose-500" : ""}`}
            />

            {error?.message && (
              <p className="mt-1 text-xs text-rose-500" role="alert">
                {error.message}
              </p>
            )}
          </div>
        );
      }}
    />
  );
}
