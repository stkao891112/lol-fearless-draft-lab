import { MainBoard } from "./components/MainBoard";
import { ToastHost } from "./components/ui/ToastHost";

export default function App() {
  return (
    <main className="h-screen overflow-hidden bg-bg text-text">
      <MainBoard />
      <ToastHost />
    </main>
  );
}
