import React from "react";

export type CardProps = React.HTMLAttributes<HTMLDivElement>;

/** Base white card. Other cards are built on top of it. */
export default function Card({ className = "", children, ...rest }: CardProps) {
  return (
    <div
      className={`rounded-3xl bg-white shadow-[0_6px_20px_rgba(30,60,100,0.07)] ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}