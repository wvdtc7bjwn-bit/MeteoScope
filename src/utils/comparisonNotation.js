// Format numeric display labels without changing source data or prose.
export function formatComparisonNotation(value) {
  return String(value ?? "").replace(
    /([−－-]?[0-9０-９]+(?:[.．][0-9０-９]+)?(?:[a-zA-Zａ-ｚＡ-Ｚ％%℃°/／弱強]|メートル|時間|地点|件|点|本|人|日|分|秒|回|年|歳)*)\s*(未満|以上|以下)/gu,
    (_, amount, comparison) => ({ 未満: "＜", 以上: "≥", 以下: "≤" })[comparison] + amount
  );
}
