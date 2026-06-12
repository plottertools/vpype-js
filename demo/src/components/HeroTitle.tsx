/**
 * The hero title, plotted by vpype-js itself: "vpype-js" rendered as Hershey
 * font strokes, animated left-to-right like a pen drawing each stroke in
 * sequence (stagger proportional to cumulative stroke length).
 */

import { useEffect, useState } from "react";
import { lineLength, linePoints, textLine } from "vpype-js";
import { loadFont } from "vpype-js/fonts";

interface Stroke {
  points: string; // "x,y x,y ..."
  len: number;
  delay: number;
}

interface TitleData {
  strokes: Stroke[];
  viewBox: string;
}

const TOTAL_DURATION = 2.2; // seconds for the whole title

export default function HeroTitle() {
  const [data, setData] = useState<TitleData | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const font = await loadFont("futural");
      const lc = textLine("vpype-js", font, { size: 100 });
      const bounds = lc.bounds();
      if (!bounds || cancelled) return;

      // draw strokes in pen order: left to right by starting x
      const lines = [...lc.lines].sort((a, b) => a[0] - b[0]);
      const lengths = lines.map((line) => lineLength(line));
      const total = lengths.reduce((s, l) => s + l, 0);

      let cum = 0;
      const strokes: Stroke[] = lines.map((line, i) => {
        const delay = (cum / total) * TOTAL_DURATION;
        cum += lengths[i];
        return {
          points: linePoints(line)
            .map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
            .join(" "),
          len: lengths[i],
          delay,
        };
      });

      const pad = 8;
      setData({
        strokes,
        viewBox: `${bounds[0] - pad} ${bounds[1] - pad} ${bounds[2] - bounds[0] + 2 * pad} ${
          bounds[3] - bounds[1] + 2 * pad
        }`,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!data) {
    // reserve space so the layout doesn't jump
    return <div style={{ aspectRatio: "640 / 130", maxWidth: 640 }} />;
  }

  return (
    <svg
      className="hero-title-svg"
      viewBox={data.viewBox}
      role="img"
      aria-label="vpype-js"
    >
      {data.strokes.map((s, i) => (
        <polyline
          key={i}
          className="pen-draw"
          points={s.points}
          style={
            {
              "--len": s.len.toFixed(1),
              "--delay": `${s.delay.toFixed(2)}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </svg>
  );
}
