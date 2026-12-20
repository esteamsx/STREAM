// Baileys' multi-file auth state stores key "<type>-<id>" as "<type>-<id>.json" with "/" -> "__" and ":" -> "-".
// The bot's MongoDB auth state stores the raw key. This maps a saved file name back to the Mongo key.
export function fileNameToKey(name) {
  const base = String(name).replace(/\.json$/i, "");
  if (base === "creds") return "creds";
  let key = base.replace(/__/g, "/");
  if (key.startsWith("sender-key-") && !key.startsWith("sender-key-memory-")) key = key.replace(/--/g, "::");
  return key;
}
