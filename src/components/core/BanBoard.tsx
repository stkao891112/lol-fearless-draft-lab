// Block 05 T1 實作（stub 由 T0 主管建立，props 簽名不可改）｜docs/02 §5.2 BAN RECOMMENDATIONS
// 資料：useEvaluatedSeries() 的 banList／baitWatch／oppChampions（reasons.headline）
interface BanBoardProps {
  /** 滑過某 Ban 列時呼叫 championId；離開時呼叫 null（給 FunctionMatrix 預覽） */
  onHoverBan: (championId: string | null) => void;
}

export function BanBoard(_props: BanBoardProps) {
  return <div data-testid="ban-board" />;
}
