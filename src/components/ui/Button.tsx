import React, { forwardRef } from "react";
import { cn } from "@/src/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "outline" | "glass" | "ghost";
  size?: "sm" | "md" | "lg";
  isShimmer?: boolean;
  loading?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      isShimmer = false,
      loading = false,
      children,
      disabled,
      ...props
    },
    ref,
  ) => {
    const variants = {
      primary:
        "bg-primary text-white hover:bg-primary-dark shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
      outline:
        "border border-border-strong bg-surface-card text-foreground hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
      glass:
        "glass text-foreground hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
      ghost:
        "text-secondary hover:bg-surface-elevated hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
    };

    const sizes = {
      sm: "px-3.5 py-2 text-xs",
      md: "px-5 py-2.5 text-sm",
      lg: "px-7 py-3.5 text-base",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        data-shimmer={isShimmer ? "disabled-a11y" : undefined}
        className={cn(
          "relative inline-flex items-center justify-center rounded-xl font-semibold transition-colors active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none overflow-hidden",
          variants[variant],
          sizes[size],
          className,
        )}
        {...props}
      >
        {loading ? (
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
            <span>Processando...</span>
          </div>
        ) : (
          <span className="contents">{children}</span>
        )}
      </button>
    );
  },
);

Button.displayName = "Button";
export { Button };
