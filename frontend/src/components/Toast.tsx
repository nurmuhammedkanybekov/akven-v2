import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

type Tone = "success" | "danger";
/** One thing to do about the message, such as "Undo". */
export interface ToastAction { label: string; run: () => void }
interface ToastItem { id: number; message: string; tone: Tone; action?: ToastAction }
const ToastContext = createContext<(message: string, tone?: Tone, action?: ToastAction) => void>(() => {});

/** Short confirmations ("Saved") and errors. Announced to screen readers, dismissed automatically. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((message: string, tone: Tone = "success", action?: ToastAction) => {
    const id = Date.now() + Math.random();
    setItems((list) => [...list.slice(-3), { id, message, tone, action }]);
    window.setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), tone === "danger" || action ? 7000 : 3500);
  }, []);
  const value = useMemo(() => push, [push]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="av-toasts" aria-live="polite" aria-atomic="false">
        {items.map((t) => (
          <div key={t.id} className={`av-toast av-toast--${t.tone}`} role={t.tone === "danger" ? "alert" : "status"}>
            {t.message}
            {t.action && <button type="button" onClick={() => { t.action!.run(); setItems((list) => list.filter((x) => x.id !== t.id)); }}>{t.action.label}</button>}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
