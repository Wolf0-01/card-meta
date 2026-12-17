import Link from "next/link";
import { ButtonHTMLAttributes, ReactNode } from "react";

import {
  BTN_DLM_DANGER,
  BTN_DLM_PRIMARY,
  BTN_DLM_SECONDARY,
} from "@/lib/buttonStyles";

type Variant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "success"
  | "danger";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: Variant;
  size?: Size;
  href?: string;
  fullWidth?: boolean;
}

export default function Button({
  children,
  variant = "primary",
  size = "md",
  href,
  fullWidth = false,
  className = "",
  ...props
}: ButtonProps) {
  const variants = {
    primary: BTN_DLM_PRIMARY,

    secondary: BTN_DLM_SECONDARY,

    outline: BTN_DLM_SECONDARY,

    ghost:
      "rounded text-foreground transition-colors duration-150 hover:bg-surface",

    success: BTN_DLM_PRIMARY,

    danger: BTN_DLM_DANGER,
  };

  const sizes = {
    sm: "px-3 py-1.5 text-[10px]",
    md: "px-4 py-2 text-[11px]",
    lg: "px-6 py-3 text-xs",
  };

  const classes = `
    inline-flex
    items-center
    justify-center
    font-black
    uppercase
    tracking-[0.1em]
    focus:outline-none
    focus:ring-2
    focus:ring-primary/30
    disabled:opacity-50
    disabled:pointer-events-none
    ${variants[variant]}
    ${sizes[size]}
    ${fullWidth ? "w-full" : ""}
    ${className}
  `;

  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button className={classes} {...props}>
      {children}
    </button>
  );
}