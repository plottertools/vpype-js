import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { setSeed, writeSvg, type ColorMode, type Document } from "vpype-js";

import ErrorBanner from "../components/ErrorBanner";
import Section from "../components/Section";
import SvgPreview from "../components/SvgPreview";
import { decodeShare, encodeShare } from "../lib/hashShare";
import { useExecute } from "../lib/runner";
import { computeStats, fmtCount, fmtLength, fmtTime } from "../lib/stats";

export interface PlaygroundHandle {
  openPipeline(pipeline: string, seed?: number): void;
}

const DEFAULT_PIPELINE =
  "repeat 6 rect 0 0 5cm 3cm rotate '%_i*10%' end linemerge linesort layout a6";

const PlaygroundSection = forwardRef<PlaygroundHandle>(function PlaygroundSection(_props, ref) {
  const [pipeline, setPipeline] = useState(DEFAULT_PIPELINE);
  const [seed, setSeedValue] = useState(42);
  const [colorMode, setColorMode] = useState<ColorMode>("layer");
  const [doc, setDoc] = useState<Document | null>(null);
  const [shared, setShared] = useState(false);
  const { busy, error, run } = useExecute();
  const sectionRef = useRef<HTMLDivElement>(null);

  const runPipeline = async (p: string, s: number) => {
    setSeed(s);
    const result = await run(p);
    if (result) setDoc(result);
  };

  useImperativeHandle(ref, () => ({
    openPipeline(p: string, s = 42) {
      setPipeline(p);
      setSeedValue(s);
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      void runPipeline(p, s);
    },
  }));

  // on mount: shared hash takes priority, else run the default example
  useEffect(() => {
    const sharedState = decodeShare(location.hash);
    if (sharedState) {
      setPipeline(sharedState.pipeline);
      setSeedValue(sharedState.seed);
      setColorMode(sharedState.colorMode as ColorMode);
      void runPipeline(sharedState.pipeline, sharedState.seed);
      setTimeout(
        () => sectionRef.current?.scrollIntoView({ behavior: "smooth" }),
        100
      );
    } else {
      void runPipeline(DEFAULT_PIPELINE, 42);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const share = async () => {
    const hash = encodeShare({ pipeline, colorMode, seed });
    history.replaceState(null, "", hash);
    try {
      await navigator.clipboard.writeText(location.href);
      setShared(true);
      setTimeout(() => setShared(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  const svg = doc ? writeSvg(doc, { colorMode, setDate: false }) : null;
  const stats = doc ? computeStats(doc) : null;

  return (
    <div ref={sectionRef}>
      <Section
        no="02"
        title="Pipeline playground"
        sub="vpype syntax · JS expressions"
        description={
          <>
            Chain commands exactly like the vpype CLI: generators (
            <code>circle</code>, <code>text</code>, <code>random</code>…), blocks (
            <code>grid</code>, <code>repeat</code>, <code>forlayer</code>) and{" "}
            <code>%JavaScript expressions%</code>. Cmd/Ctrl-Enter runs it.
          </>
        }
        id="playground"
      >
        <div className="stack">
          <textarea
            className="pipeline-editor"
            value={pipeline}
            spellCheck={false}
            onChange={(e) => setPipeline(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                void runPipeline(pipeline, seed);
              }
            }}
          />
          <div className="row spread">
            <div className="row">
              <button
                className="primary"
                disabled={busy}
                onClick={() => void runPipeline(pipeline, seed)}
              >
                {busy ? "running…" : "▶ run pipeline"}
              </button>
              <label className="row">
                seed
                <input
                  type="number"
                  value={seed}
                  style={{ width: 80 }}
                  onChange={(e) => setSeedValue(Number(e.target.value) || 0)}
                />
              </label>
              <label className="row">
                colors
                <select
                  value={colorMode}
                  onChange={(e) => setColorMode(e.target.value as ColorMode)}
                >
                  <option value="layer">by layer</option>
                  <option value="path">by path</option>
                  <option value="default">document</option>
                  <option value="none">ink only</option>
                </select>
              </label>
            </div>
            <button onClick={share}>{shared ? "link copied ✓" : "⎘ share URL"}</button>
          </div>

          <ErrorBanner error={error} />

          <SvgPreview
            svg={svg}
            label="output"
            tag={busy ? "running…" : undefined}
            emptyText={busy ? "running…" : "run a pipeline to see the result"}
          />
          {stats && (
            <div className="stats-line">
              {fmtCount(stats.layers)} layer{stats.layers === 1 ? "" : "s"} ·{" "}
              {fmtCount(stats.paths)} paths · {fmtCount(stats.segments)} segments ·
              draw {fmtLength(stats.drawMm)} · pen-up {fmtLength(stats.penUpMm)} · ~
              {fmtTime(stats.plotSeconds)} plot time
            </div>
          )}
        </div>
      </Section>
    </div>
  );
});

export default PlaygroundSection;
