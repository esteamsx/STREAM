import { spawn } from "node:child_process";

const DEFAULT_PATH = process.env.STOCKFISH_PATH || "stockfish";
const MAX_MS = 900;

function parseInfo(line) {
  const depth = Number((line.match(/\bdepth (\d+)/) || [])[1]) || 0;
  const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)/);
  const score = scoreMatch ? (scoreMatch[1] === "mate" ? (Number(scoreMatch[2]) > 0 ? 100000 : -100000) : Number(scoreMatch[2])) : null;
  const pv = line.match(/\bpv (\S+)/);
  return { depth, score, pv: pv ? pv[1] : null };
}

export async function analyzeFenWithStockfish(fen, { depth = 12, timeMs = 300 } = {}) {
  const limit = Math.max(100, Math.min(MAX_MS, Number(timeMs) || 300));
  return new Promise((resolve) => {
    let proc;
    try { proc = spawn(DEFAULT_PATH, [], { stdio: ["pipe", "pipe", "ignore"] }); }
    catch { resolve(null); return; }
    let latest = null;
    let out = "";
    let done = false;
    const finish = (value) => { if (done) return; done = true; clearTimeout(timer); try { proc.kill(); } catch {} resolve(value); };
    const timer = setTimeout(() => finish(latest), limit + 250);
    proc.stdout.on("data", (chunk) => {
      out += chunk.toString();
      const lines = out.split(/\r?\n/);
      out = lines.pop() || "";
      for (const line of lines) {
        if (line.startsWith("info ")) {
          const parsed = parseInfo(line);
          if (parsed.depth >= (latest?.depth || 0)) latest = parsed;
        }
        if (line.startsWith("bestmove ")) {
          const best = line.split(/\s+/)[1];
          finish(latest ? { ...latest, pv: best || latest.pv, bestMove: best || null, engine: "stockfish" } : (best ? { bestMove: best, engine: "stockfish" } : null));
        }
      }
    });
    proc.on("error", () => finish(null));
    proc.on("close", () => finish(latest));
    try {
      proc.stdin.write("uci\nsetoption name Threads value 1\nsetoption name Hash value 16\nisready\nposition fen " + String(fen) + "\ngo depth " + Math.max(8, Math.min(18, Number(depth) || 12)) + " movetime " + limit + "\n");
    } catch { finish(null); }
  });
}

export function stockfishConfigured() { return Boolean(process.env.STOCKFISH_PATH || process.env.STOCKFISH_ENABLED === "1"); }
