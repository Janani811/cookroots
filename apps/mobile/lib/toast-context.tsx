import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { Toast, type ToastData, type ToastTone } from "@/components/ui/Toast";
import { haptics } from "@/lib/haptics";

type ToastApi = {
  show: (message: string, tone?: ToastTone) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  /** Shows `err.message` when it is an Error, else the fallback. */
  fromError: (err: unknown, fallback: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const DURATION_MS = 3200;

/** Lightweight, non-blocking feedback that replaces alert() for routine messages. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastData | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const nextId = useRef(0);

  const show = useCallback((message: string, tone: ToastTone = "neutral") => {
    clearTimeout(timer.current);
    if (tone === "error") haptics.error();
    else if (tone === "success") haptics.success();
    setToast({ id: ++nextId.current, message, tone });
    timer.current = setTimeout(() => setToast(null), DURATION_MS);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (m) => show(m, "success"),
      error: (m) => show(m, "error"),
      fromError: (err, fallback) => show(err instanceof Error && err.message ? err.message : fallback, "error"),
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
