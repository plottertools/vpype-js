import { useEffect, useMemo, useRef, useState } from "react";
import { readMultilayerSvg, writeSvg, type Document } from "vpype-js";

import CliCommand from "../components/CliCommand";
import ErrorBanner from "../components/ErrorBanner";
import Section from "../components/Section";
import StatCards from "../components/StatCards";
import SvgPreview from "../components/SvgPreview";
import { downloadText } from "../lib/download";
import {
  buildOptimizerPipeline,
  cliCommandFor,
  DEFAULT_SETTINGS,
  type OptimizerSettings,
} from "../lib/pipeline";
import { useExecute } from "../lib/runner";
import { computeStats, PX_PER_MM, type DocStats } from "../lib/stats";
import DropZone from "./optimizer/DropZone";
import HpglPanel from "./optimizer/HpglPanel";
import OptimizerControls from "./optimizer/OptimizerControls";

interface AfterState {
  doc: Document;
  stats: DocStats;
  svg: string;
}

type BeforeState =
  | { ok: true; doc: Document; stats: DocStats; svg: string }
  | { ok: false; parseError: string };

const AUTO_RUN_SEGMENT_LIMIT = 20_000;

export default function OptimizerSection() {
  const [svgText, setSvgText] = useState<string | null>(null);
  const [fileName, setFileName] = useState("input.svg");
  const [settings, setSettings] = useState<OptimizerSettings>(DEFAULT_SETTINGS);
  const [after, setAfter] = useState<AfterState | null>(null);
  const { busy, error, run } = useExecute();

  // source of truth is the SVG string; the "before" document is re-parsed
  // (memoized) and never passed to execute(), which mutates its input
  const before = useMemo((): BeforeState | null => {
    if (!svgText) return null;
    try {
      const doc = readMultilayerSvg(svgText, settings.quantizationMm * PX_PER_MM);
      return {
        ok: true,
        doc,
        stats: computeStats(doc),
        svg: writeSvg(doc, { colorMode: "layer", setDate: false }),
      };
    } catch (err) {
      return { ok: false, parseError: err instanceof Error ? err.message : String(err) };
    }
  }, [svgText, settings.quantizationMm]);

  const beforeOk = before?.ok ? before : null;
  const pipeline = buildOptimizerPipeline(settings);
  const manualMode =
    settings.twoOpt || (beforeOk?.stats.segments ?? 0) > AUTO_RUN_SEGMENT_LIMIT;

  const optimize = async () => {
    if (!svgText || !beforeOk) return;
    if (!pipeline) {
      setAfter({ doc: beforeOk.doc, stats: beforeOk.stats, svg: beforeOk.svg });
      return;
    }
    // fresh parse: execute() mutates the document it's given
    const fresh = readMultilayerSvg(svgText, settings.quantizationMm * PX_PER_MM);
    const doc = await run(pipeline, fresh);
    if (doc) {
      setAfter({
        doc,
        stats: computeStats(doc),
        svg: writeSvg(doc, { colorMode: "layer", setDate: false }),
      });
    }
  };

  // auto-run (debounced) unless in manual mode
  const optimizeRef = useRef(optimize);
  optimizeRef.current = optimize;
  useEffect(() => {
    if (!svgText || !beforeOk || manualMode) return;
    const timer = setTimeout(() => optimizeRef.current(), 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svgText, pipeline, settings.quantizationMm, manualMode]);

  const onLoad = (text: string, name: string) => {
    setAfter(null);
    setSvgText(text);
    setFileName(name);
  };

  return (
    <Section
      no="01"
      title="Optimize your SVG"
      sub="runs locally · nothing uploaded"
      description={
        <>
          Plotters waste most of their time traveling with the pen up. Merging
          touching paths and sorting the draw order routinely cuts pen-up travel
          by 80–95% — same drawing, a fraction of the plot time.
        </>
      }
      id="optimize"
    >
      {!svgText ? (
        <DropZone onLoad={onLoad} />
      ) : (
        <div className="stack">
          <div className="file-banner">
            <span className="name">{fileName}</span>
            {beforeOk && (
              <span>
                {beforeOk.stats.paths.toLocaleString()} paths ·{" "}
                {beforeOk.stats.segments.toLocaleString()} segments
              </span>
            )}
            <button className="small" onClick={() => setSvgText(null)}>
              ✕ load another file
            </button>
            <label className="row" style={{ marginLeft: "auto" }}>
              <span className="hint">read precision</span>
              <select
                value={settings.quantizationMm}
                onChange={(e) =>
                  setSettings({ ...settings, quantizationMm: Number(e.target.value) })
                }
              >
                <option value={0.05}>0.05mm (fine)</option>
                <option value={0.1}>0.1mm (default)</option>
                <option value={0.5}>0.5mm (coarse)</option>
              </select>
            </label>
          </div>

          {before && !before.ok && <ErrorBanner error={before.parseError} />}

          {beforeOk && (
            <>
              <div className="sheet">
                <div className="sheet-label">
                  <span>optimization pipeline</span>
                  {busy && <span className="tag busy-dot">computing</span>}
                </div>
                <OptimizerControls
                  settings={settings}
                  onChange={setSettings}
                  segmentCount={beforeOk.stats.segments}
                />
                {manualMode && (
                  <div className="row mt">
                    <button className="primary" disabled={busy} onClick={optimize}>
                      {busy ? "optimizing…" : "▶ optimize"}
                    </button>
                    <span className="hint">
                      auto-run is off for two-opt / very large files
                    </span>
                  </div>
                )}
              </div>

              <ErrorBanner error={error} />

              <StatCards before={beforeOk.stats} after={after?.stats} />

              <div className="two-col">
                <SvgPreview svg={beforeOk.svg} label="before" tag={fileName} />
                <SvgPreview
                  svg={after?.svg ?? null}
                  label="after"
                  tag={pipeline || "no operations selected"}
                  emptyText={busy ? "optimizing…" : "waiting for first run…"}
                />
              </div>

              <CliCommand command={cliCommandFor(pipeline, fileName)} />
              <p className="hint" style={{ margin: "0 0 4px" }}>
                The controls above literally build this pipeline — the demo runs it
                with <code>execute(pipeline, doc)</code> from the vpype-js library.
              </p>

              <div className="row">
                <button
                  className="primary"
                  disabled={!after}
                  onClick={() =>
                    after &&
                    downloadText(
                      fileName.replace(/\.svg$/i, "") + "-optimized.svg",
                      writeSvg(after.doc, { setDate: false }),
                      "image/svg+xml"
                    )
                  }
                >
                  ↓ download optimized SVG
                </button>
              </div>

              <HpglPanel
                svgText={svgText}
                fileName={fileName}
                optimizePipeline={pipeline}
                quantizationMm={settings.quantizationMm}
              />
            </>
          )}
        </div>
      )}
    </Section>
  );
}
