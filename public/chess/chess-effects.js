export function moveSoundKind(info, isCheck) {
  if (!info) return null;
  if (info.capture && String(info.piece || "").toLowerCase() === "n") return "knightCapture";
  if (String(info.san || "").endsWith("#")) return null;
  if (isCheck) return "check";
  return info.capture ? "capture" : "move";
}
