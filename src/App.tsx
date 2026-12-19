import { MainBoard } from "./components/MainBoard";
import { PrepSheet } from "./components/prep/PrepSheet";
import { ToastHost } from "./components/ui/ToastHost";
import { useGlobalHotkeys } from "./components/ui/useGlobalHotkeys";
import { WarRoom } from "./components/warroom/WarRoom";
import { useDraftStore } from "./store/useDraftStore";

export default function App() {
  const view = useDraftStore((s) => s.view);
  useGlobalHotkeys();
  return (
    <main className={view === "PREP" ? "min-h-screen bg-bg text-text" : "h-screen overflow-hidden bg-bg text-text"}>
      {view === "MAIN" && <MainBoard />}
      {view === "WAR_ROOM" && <WarRoom />}
      {view === "PREP" && <PrepSheet />}
      <ToastHost />
    </main>
  );
}
