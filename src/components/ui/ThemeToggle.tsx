import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext";
import { cn } from "../../lib/utils";

interface ThemeToggleProps {
  className?: string;
  showLabel?: boolean;
}

export function ThemeToggle({ className, showLabel = false }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const label = isDark ? "Mudar para modo claro" : "Mudar para modo escuro";

  return (
    <motion.button
      whileTap={{ scale: 0.94 }}
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center justify-center rounded-xl border border-border bg-surface-card text-secondary transition-colors hover:border-border-strong hover:bg-surface-elevated hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        showLabel
          ? "min-h-11 w-full justify-between px-4 py-2.5 text-sm font-semibold"
          : "h-11 w-11 shrink-0",
        className,
      )}
    >
      {showLabel ? (
        <>
          <span>{isDark ? "Tema escuro" : "Tema claro"}</span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-dim">
            {isDark ? (
              <Moon className="h-4 w-4 text-primary" />
            ) : (
              <Sun className="h-4 w-4 text-amber-500" />
            )}
            {isDark ? "Usar claro" : "Usar escuro"}
          </span>
        </>
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={isDark ? "sun" : "moon"}
            initial={{ rotate: -45, scale: 0.72, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={{ rotate: 45, scale: 0.72, opacity: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="inline-flex"
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </motion.span>
        </AnimatePresence>
      )}
    </motion.button>
  );
}
