"use client";

import React from "react";
import { Controller, Control, FieldError, RegisterOptions } from "react-hook-form";
import { onlyPhone } from "../utils/Utils";

export interface InputFieldsProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "pattern"> {
  error?: FieldError | { message?: string };
  type?: string;
  fieldName: string;
  control: Control<any>;
  rules?: RegisterOptions;
  label?: React.ReactNode;
  phone?: boolean;
  disabled?: boolean;
  maxlimit?: number | string;
  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
  helperText?: string;
  pattern?: string | RegExp;
  variant?: "light" | "dark" | "auth";
  leftIcon?: React.ComponentType<{ className?: string }>;
  rightAdornment?: React.ReactNode;
  className?: string;
}

export default function InputFields({
  error,
  type = "text",
  fieldName,
  control,
  rules,
  label,
  phone,
  disabled,
  maxlimit,
  inputProps,
  helperText,
  pattern,
  variant = "light",
  leftIcon: LeftIcon,
  rightAdornment,
  className = "",
  placeholder,
  ...rest
}: InputFieldsProps) {
  return (
    <Controller
      name={fieldName}
      control={control}
      rules={rules}
      render={({ field }) => {
        const isInvalid = Boolean(error);
        const rawValue = field.value ?? "";
        const displayValue = phone ? onlyPhone(rawValue) : rawValue;

        const isDark = variant === "dark";
        const isAuth = variant === "auth";

        return (
          <div className={className}>
            {label && (
              <label
                htmlFor={fieldName}
                className={`mb-1.5 block text-xs font-semibold ${
                  isAuth
                    ? "leading-4 text-[#6b7a8a]"
                    : isDark ? "text-slate-300" : "text-slate-700"
                }`}
              >
                {label}
                {rules?.required && !isAuth && (
                  <span className="ml-1 text-rose-500">*</span>
                )}
              </label>
            )}

            <div className="relative flex items-center">
              {LeftIcon && (
                <div className={`pointer-events-none absolute flex items-center justify-center ${
                  isAuth ? "left-4 text-[#8d9ba8]" : "left-3.5 text-slate-400"
                }`}>
                  <LeftIcon className={isAuth ? "size-[18px]" : "size-5"} />
                </div>
              )}

              <input
                {...field}
                {...rest}
                {...(inputProps || {})}
                id={fieldName}
                type={type}
                disabled={disabled}
                placeholder={placeholder}
                value={displayValue}
                onChange={(e) => {
                  const next = e.target.value;
                  if (pattern) {
                    const test =
                      pattern instanceof RegExp ? pattern : new RegExp(pattern);
                    if (!test.test(next)) return;
                  }
                  if (
                    maxlimit !== undefined &&
                    next !== "" &&
                    Number(next) > Number(maxlimit)
                  ) {
                    return;
                  }
                  field.onChange(e);
                }}
                aria-invalid={isInvalid}
                className={`w-full border outline-none transition-colors duration-150 ${
                  isAuth
                    ? `h-12 rounded-[14px] text-base font-medium lg:text-sm ${LeftIcon ? "pl-[41px]" : "pl-4"} ${rightAdornment ? "pr-16" : "pr-4"}`
                    : `rounded-xl px-3.5 py-2.5 text-sm ${LeftIcon ? "pl-11" : ""} ${rightAdornment ? "pr-11" : ""}`
                } ${
                  isAuth
                    ? `bg-[#f3f7fa] text-[#12202b] placeholder:text-[#8d9ba8] focus:ring-2 ${
                        isInvalid ? "" : "border-transparent focus:border-[#169ad9] focus:ring-[#169ad9]/20"
                      }`
                    : isDark
                    ? "border-slate-700 bg-slate-900/90 text-white placeholder:text-slate-500 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20"
                    : "border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20"
                } ${
                  isInvalid
                    ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/20"
                    : ""
                } disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-60`}
              />

              {rightAdornment && (
                <div className={`absolute flex items-center justify-center ${isAuth ? "right-[15px]" : "right-3.5"}`}>
                  {rightAdornment}
                </div>
              )}
            </div>

            {(error?.message || helperText) && (
              <p className="mt-1 text-xs text-rose-500" role="alert">
                {error?.message || helperText}
              </p>
            )}
          </div>
        );
      }}
    />
  );
}