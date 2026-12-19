// Block 05 T0｜把 store.toasts 轉給 sonner 顯示（docs/02 §4.1 互斥 toast）。
// store 仍是唯一來源：顯示後立即 dismissToast，避免重複顯示。
import { useEffect } from "react";
import { Toaster, toast } from "sonner";
import { useDraftStore } from "../../store/useDraftStore";

export function ToastHost() {
  const toasts = useDraftStore(s => s.toasts);
  const dismissToast = useDraftStore(s => s.dismissToast);

  useEffect(() => {
    for (const t of toasts) {
      if (t.kind === "warning") toast.warning(t.message, { id: t.id });
      else toast(t.message, { id: t.id });
      dismissToast(t.id);
    }
  }, [toasts, dismissToast]);

  return <Toaster theme="dark" position="bottom-right" richColors closeButton duration={3000} />;
}
