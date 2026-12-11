import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { RotateCcw } from "lucide-react";
import { AanWord } from "@/components/aan/AanWord";
import { cn } from "@/lib/utils";

type Cell = "X" | "O" | null;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

function winner(b: Cell[]): { who: "X" | "O"; line: number[] } | null {
  for (const l of LINES) {
    const [a, c, d] = l;
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return { who: b[a] as "X" | "O", line: l };
  }
  return null;
}

/** Aan is good, not perfect: takes a win or a block most of the time, sometimes gets distracted. */
function aanMove(b: Cell[]): number {
  const free = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  const finish = (who: "X" | "O") =>
    LINES.map((l) => (l.filter((i) => b[i] === who).length === 2 ? l.find((i) => !b[i]) : undefined)).find((i) => i !== undefined);
  if (Math.random() < 0.8) {
    const win = finish("X");
    if (win !== undefined) return win;
    const block = finish("O");
    if (block !== undefined) return block;
    if (!b[4]) return 4;
    const corners = [0, 2, 6, 8].filter((i) => !b[i]);
    if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
  }
  return free[Math.floor(Math.random() * free.length)];
}

export const TALK = {
  start: ["Your move. I'm X, obviously.", "Best of forever?", "I've been practising on spreadsheets."],
  aanWin: ["Three in a row. Like a good ROAS streak.", "GG. Rematch while the bolts tighten?", "That one's going in my quarterly report."],
  youWin: ["Okay, you got me. Fair and square.", "Well played. I'll blame the maintenance.", "You win this round. I'm writing this down."],
  draw: ["A draw. Perfectly balanced, like your budgets.", "Nobody wins. Very diplomatic of us.", "Stalemate. Again?"],
  thinking: ["Hmm…", "Calculating…", "Bold move."],
};
const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];

const center = (i: number) => ({ x: (i % 3) * 100 + 50, y: Math.floor(i / 3) * 100 + 50 });
const draw = (delay = 0, duration = 0.32) => ({
  initial: { pathLength: 0, opacity: 0 },
  animate: { pathLength: 1, opacity: 1 },
  transition: { pathLength: { duration, delay, ease: [0.65, 0, 0.35, 1] as const }, opacity: { duration: 0.01, delay } },
});

/**
 * Tic-tac-toe against Aan, drawn as lines only: four thin strokes for the grid, marks that draw themselves, and a stroke
 * through the winning three. Aan is X in coral; you are O in primary. Aan's comments go out through `onLine`.
 */
export function TicTacToe({ onLine }: { onLine?: (line: string) => void }) {
  const reduce = useReducedMotion();
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null));
  const [youFirst, setYouFirst] = useState(true);
  const [turn, setTurn] = useState<"O" | "X">("O");
  const [score, setScore] = useState({ you: 0, aan: 0, draw: 0 });
  const [line, setLine] = useState(TALK.start[0]);
  const [focus, setFocus] = useState(4);
  const [round, setRound] = useState(0);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const result = winner(board);
  const over = !!result || board.every(Boolean);

  useEffect(() => { onLine?.(line); }, [line, onLine]);

  const settle = (b: Cell[]) => {
    const w = winner(b);
    if (w) {
      setScore((s) => (w.who === "O" ? { ...s, you: s.you + 1 } : { ...s, aan: s.aan + 1 }));
      setLine(pick(w.who === "O" ? TALK.youWin : TALK.aanWin));
      return true;
    }
    if (b.every(Boolean)) {
      setScore((s) => ({ ...s, draw: s.draw + 1 }));
      setLine(pick(TALK.draw));
      return true;
    }
    return false;
  };

  // Aan's turn
  useEffect(() => {
    if (turn !== "X" || over) return;
    setLine(pick(TALK.thinking));
    const t = window.setTimeout(() => {
      setBoard((b) => {
        const nb = [...b];
        nb[aanMove(b)] = "X";
        if (!settle(nb)) setTurn("O");
        return nb;
      });
    }, 620);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, over]);

  const play = (i: number) => {
    if (turn !== "O" || board[i] || over) return;
    const nb = [...board];
    nb[i] = "O";
    setBoard(nb);
    if (!settle(nb)) setTurn("X");
  };

  const again = () => {
    const nextYouFirst = !youFirst;
    setYouFirst(nextYouFirst);
    setBoard(Array(9).fill(null));
    setRound((r) => r + 1);
    setTurn(nextYouFirst ? "O" : "X");
    setLine(nextYouFirst ? pick(TALK.start) : "My turn to start. Watch closely.");
  };

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const move = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key as "ArrowRight"];
    if (move !== undefined) {
      e.preventDefault();
      const n = (i + move + 9) % 9;
      setFocus(n);
      cells.current[n]?.focus();
    }
  };

  const ink = (v: Cell) => (v === "X" ? "hsl(var(--highlight))" : "hsl(var(--primary))");
  const winA = result && center(result.line[0]);
  const winB = result && center(result.line[2]);
  const stretch = (a: { x: number; y: number }, b: { x: number; y: number }, k: number) => ({ x: a.x + (a.x - b.x) * k, y: a.y + (a.y - b.y) * k });

  return (
    <div className="w-full max-w-[208px]">
      <div className="relative aspect-square">
        <svg viewBox="0 0 300 300" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          {/* the grid: four strokes */}
          {[
            [100, 14, 100, 286],
            [200, 14, 200, 286],
            [14, 100, 286, 100],
            [14, 200, 286, 200],
          ].map(([x1, y1, x2, y2], i) => (
            <motion.line
              key={`g${i}`}
              x1={x1} y1={y1} x2={x2} y2={y2}
              stroke="hsl(var(--foreground) / 0.2)"
              strokeWidth={3}
              strokeLinecap="round"
              {...(reduce ? {} : draw(0.08 * i, 0.5))}
            />
          ))}
          {board.map((v, i) => {
            if (!v) return null;
            const { x, y } = center(i);
            const d = reduce ? {} : draw();
            return v === "X" ? (
              <g key={`${round}-${i}`} stroke={ink(v)} strokeWidth={9} strokeLinecap="round" fill="none">
                <motion.path d={`M${x - 22} ${y - 22} L${x + 22} ${y + 22}`} {...d} />
                <motion.path d={`M${x + 22} ${y - 22} L${x - 22} ${y + 22}`} {...(reduce ? {} : draw(0.16))} />
              </g>
            ) : (
              <motion.circle
                key={`${round}-${i}`}
                cx={x} cy={y} r={25}
                stroke={ink(v)} strokeWidth={9} fill="none" strokeLinecap="round"
                style={{ rotate: -90, transformOrigin: `${x}px ${y}px` }}
                {...(reduce ? {} : draw(0, 0.4))}
              />
            );
          })}
          {result && winA && winB && (() => {
            const a = stretch(winA, winB, 0.32);
            const b = stretch(winB, winA, 0.32);
            return (
              <motion.line
                key={`win-${round}`}
                x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                stroke={ink(result.who)}
                strokeWidth={6}
                strokeLinecap="round"
                strokeOpacity={0.6}
                {...(reduce ? {} : draw(0.3, 0.45))}
              />
            );
          })()}
        </svg>
        <div role="grid" aria-label="Tic-tac-toe against Aan" className="absolute inset-0 grid grid-cols-3 grid-rows-3">
          {board.map((v, i) => (
            <button
              key={i}
              ref={(el) => (cells.current[i] = el)}
              type="button"
              role="gridcell"
              tabIndex={i === focus ? 0 : -1}
              onFocus={() => setFocus(i)}
              onKeyDown={(e) => onKey(e, i)}
              onClick={() => play(i)}
              aria-disabled={!!v || over || turn !== "O"}
              aria-label={`Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${v === "X" ? "Aan" : v === "O" ? "you" : "empty"}`}
              className={cn(
                "group m-1 flex items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                !v && !over && turn === "O" ? "cursor-pointer" : "cursor-default",
              )}
            >
              {!v && !over && turn === "O" && (
                <span aria-hidden className="h-[46%] w-[46%] rounded-full border-[5px] border-primary/0 transition-colors duration-150 group-hover:border-primary/20 group-focus-visible:border-primary/20" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 flex h-7 items-center justify-between text-2xs text-muted-foreground">
        <span className="tabular-nums">
          <AanWord className="text-highlight" /> {score.aan} · you {score.you} · draws {score.draw}
        </span>
        {over ? (
          <button type="button" onClick={again} className="flex h-7 items-center gap-1 rounded-md px-2 font-medium text-primary-text hover:bg-hover">
            <RotateCcw className="h-3 w-3" /> Play again
          </button>
        ) : (
          <span className={cn(turn === "X" && "text-highlight")}>{turn === "O" ? "Your move" : "Aan's thinking…"}</span>
        )}
      </div>
      <span className="sr-only" aria-live="polite">{line}</span>
    </div>
  );
}
