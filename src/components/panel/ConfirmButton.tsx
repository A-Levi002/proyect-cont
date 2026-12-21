"use client";

import type { ReactNode } from "react";

export function ConfirmButton({
  message,
  children,
  className = "btn btn-ghost btn-sm",
  title,
}: {
  message: string;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <button
      type="submit"
      className={className}
      title={title}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
