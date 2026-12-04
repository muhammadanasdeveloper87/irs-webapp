"use client";

import React from "react";
import { Controller, Control, FieldError, RegisterOptions } from "react-hook-form";
import { HiChevronDown } from "react-icons/hi2";

export interface SelectOption {
  label: React.ReactNode;
  value: string | number;
}

export interface SelectFieldsProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: React.ReactNode;
  fieldName: string;
  control: Control<any>;
  options?: (SelectOption | string | number)[];
  rules?: RegisterOptions;
  error?: FieldError | { message?: string };
  disabled?: boolean;
  variant?: "standard" | "filter" | "dark";
  className?: string;
  placeholder?: string;
}

export default function SelectFields({
  label,
  fieldName,
  control,
  options = [],
  rules,
  error,
  disabled,
  variant = "standard",
  className = "",
  placeholder,
  ...rest
}: SelectFieldsProps) {
  const isFilter = variant === "filter";
  const isDark = variant === "dark";

  return (
    <Controller
      name={fieldName}
      control={control}
      rules={rules}
      render={({ field }) => {
        const isInvalid = Boolean(error);
        const selectedValue = field.value ?? "";

        return (
          <div className={className}>
            {!isFilter && label && (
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

            <div className="relative flex items-center">
              <select
                {...field}
                {...rest}
                id={fieldName}
                disabled={disabled}
                value={selectedValue}
                aria-label={typeof label === "string" ? label : fieldName}
                aria-invalid={isInvalid}
                className={`w-full appearance-none rounded-xl border py-2.5 pl-3.5 pr-9 text-sm transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#0ea5e9]/20 ${
                  isFilter
                    ? "min-w-[130px] border-slate-200/90 bg-white font-medium text-slate-700 hover:bg-slate-50 focus:border-[#0ea5e9]"
                    : isDark
                    ? "border-slate-700 bg-slate-900/90 text-white focus:border-[#0ea5e9]"
                    : "border-slate-200 bg-white text-slate-800 focus:border-[#0ea5e9]"
                } ${isInvalid ? "border-rose-500" : ""} disabled:cursor-not-allowed disabled:opacity-60`}
              >
                <option value="">
                  {placeholder || (isFilter ? `${label || "Filter"} ▾` : "Select...")}
                </option>
                {options.map((opt, i) => {
                  const val = typeof opt === "object" && opt !== null && "value" in opt ? opt.value : String(opt);
                  const lbl = typeof opt === "object" && opt !== null && "label" in opt ? opt.label : String(opt);
                  return (
                    <option key={String(val) + i} value={val}>
                      {lbl as React.ReactNode}
                    </option>
                  );
                })}
              </select>

              <div className="pointer-events-none absolute right-3 flex items-center text-slate-400">
                <HiChevronDown className="size-4" />
              </div>
            </div>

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
