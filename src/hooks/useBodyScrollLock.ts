import { useEffect } from "react";

let lockCount = 0;
let originalOverflow = "";

/**
 * Trava a rolagem do body com contagem de referências para que modais
 * empilhados (ex.: detalhes + confirmação) não destravem cedo demais.
 */
export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked || typeof document === "undefined") return;
    if (lockCount === 0) {
      originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    lockCount += 1;
    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.body.style.overflow = originalOverflow;
      }
    };
  }, [locked]);
}
