import {
  fmtCount,
  fmtDelta,
  fmtLength,
  fmtTime,
  type DocStats,
} from "../lib/stats";

interface StatCardsProps {
  before: DocStats;
  after?: DocStats | null;
}

interface CellSpec {
  key: string;
  label: string;
  value: (s: DocStats) => number;
  format: (v: number) => string;
  /** true when a decrease is an improvement */
  lowerIsBetter: boolean;
}

const CELLS: CellSpec[] = [
  { key: "penup", label: "Pen-up travel", value: (s) => s.penUpMm, format: fmtLength, lowerIsBetter: true },
  { key: "time", label: "Est. plot time", value: (s) => s.plotSeconds, format: fmtTime, lowerIsBetter: true },
  { key: "paths", label: "Paths", value: (s) => s.paths, format: fmtCount, lowerIsBetter: true },
  { key: "segments", label: "Segments", value: (s) => s.segments, format: fmtCount, lowerIsBetter: true },
  { key: "draw", label: "Draw distance", value: (s) => s.drawMm, format: fmtLength, lowerIsBetter: false },
  { key: "layers", label: "Layers", value: (s) => s.layers, format: fmtCount, lowerIsBetter: false },
];

export default function StatCards({ before, after }: StatCardsProps) {
  return (
    <div className="stat-grid">
      {CELLS.map((cell) => {
        const beforeValue = cell.value(before);
        const afterValue = after ? cell.value(after) : null;
        const shown = afterValue ?? beforeValue;
        const delta = afterValue !== null ? fmtDelta(beforeValue, afterValue) : null;
        const improved =
          afterValue !== null &&
          (cell.lowerIsBetter ? afterValue < beforeValue : afterValue > beforeValue);
        const worse =
          afterValue !== null &&
          (cell.lowerIsBetter ? afterValue > beforeValue * 1.001 : false);
        return (
          <div key={cell.key} className="stat-cell">
            <div className="k">{cell.label}</div>
            <div className="v">{cell.format(shown)}</div>
            {after && (
              <div className={`d ${improved ? "good" : worse ? "bad" : "neutral"}`}>
                {delta ? `${cell.format(beforeValue)} → ${delta}` : "unchanged"}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
