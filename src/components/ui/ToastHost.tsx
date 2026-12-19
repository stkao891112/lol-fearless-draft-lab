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
      // 字串命名空間：避免與其他元件 toast()（sonner 自動數字 id）撞號而互相覆蓋
      const id = `store-${t.id}`;
      if (t.kind === "warning") toast.warning(t.message, { id });
      else toast(t.message, { id });
      dismissToast(t.id);
    }
  }, [toasts, dismissToast]);

  return <Toaster theme="dark" position="bottom-right" richColors closeButton duration={3000} />;
}
