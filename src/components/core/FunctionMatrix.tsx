// Block 05 T2 實作（stub 由 T0 主管建立，props 簽名不可改）｜docs/02 §5.2 FUNCTION MATRIX
// 基準：useEvaluatedSeries().blue／red 的 coverage、bands；預覽：engine/preview.ts previewRedAfterBan
interface FunctionMatrixProps {
  /** 非 null 時，APX 欄改顯示「Ban 掉此英雄後」的數值與燈號 */
  previewBanId: string | null;
}

export function FunctionMatrix(_props: FunctionMatrixProps) {
  return <div data-testid="function-matrix" />;
}
