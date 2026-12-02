import { spawn } from "node:child_process";

const DEFAULT_PATH = process.env.STOCKFISH_PATH || "stockfish";
const MAX_MS = 900;

export function parseStockfishInfo(line) {
  const depth = Number((line.match(/\bdepth (\d+)/) || [])[1]) || 0;
  const multipv = Number((line.match(/\bmultipv (\d+)/) || [])[1]) || 1;
  const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)/);
  const score = scoreMatch ? (scoreMatch[1] === "mate" ? (Number(scoreMatch[2]) > 0 ? 100000 : -100000) : Number(scoreMatch[2])) : null;
  const pv = line.match(/\bpv (\S+)/);
  return { depth, multipv, score, scoreType: scoreMatch ? scoreMatch[1] : null, pv: pv ? pv[1] : null };
}

export async function analyzeFenWithStockfish(fen, { depth = 12, timeMs = 300, multiPv = 1, binaryPath = DEFAULT_PATH } = {}) {
  const limit = Math.max(100, Math.min(MAX_MS, Number(timeMs) || 300));
  const lineCount = Math.max(1, Math.min(4, Number(multiPv) || 1));
  return new Promise((resolve) => {
    let proc;
    try { proc = spawn(binaryPath, [], { stdio: ["pipe", "pipe", "ignore"] }); }
    catch { resolve(null); return; }
    let latest = null;
    let latestDepth = 0;
    let latestLines = new Map();
    let out = "";
    let done = false;
    const result = () => latest ? {
      ...latest,
      alternatives: [...latestLines.values()].sort((a, b) => a.multipv - b.multipv).map((line) => ({ rank: line.multipv, move: line.pv, score: line.score, scoreType: line.scoreType })),
      engine: "stockfish",
    } : null;
    const finish = (value = result()) => { if (done) return; done = true; clearTimeout(timer); try { proc.kill(); } catch {} resolve(value); };
    const timer = setTimeout(() => finish(), limit + 250);
    proc.stdout.on("data", (chunk) => {
      out += chunk.toString();
      const lines = out.split(/\r?\n/);
      out = lines.pop() || "";
      for (const line of lines) {
        if (line.startsWith("info ")) {
          const parsed = parseStockfishInfo(line);
          if (parsed.depth > latestDepth) { latestDepth = parsed.depth; latestLines = new Map(); }
          if (parsed.depth === latestDepth) latestLines.set(parsed.multipv, parsed);
          if (parsed.multipv === 1 && parsed.depth >= (latest?.depth || 0)) latest = parsed;
        }
        if (line.startsWith("bestmove ")) {
          const best = line.split(/\s+/)[1];
          const analyzed = result();
          finish(analyzed ? { ...analyzed, pv: best || analyzed.pv, bestMove: best || analyzed.pv || null } : (best ? { bestMove: best, engine: "stockfish", alternatives: [] } : null));
        }
      }
    });
    proc.on("error", () => finish(null));
    proc.on("close", () => finish());
    try {
      proc.stdin.write("uci\nsetoption name Threads value 1\nsetoption name Hash value 16\nsetoption name MultiPV value " + lineCount + "\nisready\nposition fen " + String(fen) + "\ngo depth " + Math.max(8, Math.min(18, Number(depth) || 12)) + " movetime " + limit + "\n");
    } catch { finish(null); }
  });
}

export function stockfishConfigured() { return Boolean(process.env.STOCKFISH_PATH || process.env.STOCKFISH_ENABLED === "1"); }
