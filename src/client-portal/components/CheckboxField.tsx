"use client";

import React from "react";
import { Controller, Control } from "react-hook-form";

export interface CheckboxFieldProps {
  label: React.ReactNode;
  fieldName: string;
  control: Control<any>;
  disabled?: boolean;
  className?: string;
}

export default function CheckboxField({
  label,
  fieldName,
  control,
  disabled,
  className = "",
}: CheckboxFieldProps) {
  return (
    <Controller
      name={fieldName}
      control={control}
      render={({ field }) => (
        <label
          className={`inline-flex items-center gap-2.5 cursor-pointer text-xs font-medium text-slate-400 select-none ${className}`}
        >
          <input
            type="checkbox"
            id={fieldName}
            disabled={disabled}
            checked={Boolean(field.value)}
            onChange={(e) => field.onChange(e.target.checked)}
            className="size-4 rounded-md border-slate-700 bg-slate-800 text-[#0ea5e9] accent-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20"
          />
          <span>{label}</span>
        </label>
      )}
    />
  );
}
