// Block 05 主管整合：英雄卡（深層）→ MainBoard 的 OverridePopover 開啟通道。純畫面狀態，不進 store。
import { createContext, useContext } from "react";
import type { OverrideTarget } from "../override/OverridePopover";

export const OpenOverrideContext = createContext<(t: OverrideTarget) => void>(() => {});
export const useOpenOverride = () => useContext(OpenOverrideContext);
