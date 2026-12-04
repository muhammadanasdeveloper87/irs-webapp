import React from "react";
import cn from "./cn";

export interface ButtonContainerProps {
  children: React.ReactNode;
  isSingle?: boolean;
  className?: string;
}

export default function ButtonContainer({
  children,
  isSingle = false,
  className = "",
}: ButtonContainerProps) {
  return (
    <div className={cn("mt-6 flex items-center justify-end gap-3", className)}>
      <div className={cn("grid gap-3 w-full sm:w-auto", isSingle ? "grid-cols-1" : "grid-cols-2")}>
        {children}
      </div>
    </div>
  );
}
