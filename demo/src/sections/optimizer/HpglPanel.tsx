import { useMemo, useState } from "react";
import {
  getPlotterConfig,
  getPlotterList,
  readMultilayerSvg,
  writeHpgl,
  type Document,
} from "vpype-js";

import ErrorBanner from "../../components/ErrorBanner";
import { useExecute } from "../../lib/runner";
import { PX_PER_MM } from "../../lib/stats";
import { downloadText } from "../../lib/download";

interface HpglPanelProps {
  svgText: string | null;
  fileName: string;
  optimizePipeline: string;
  quantizationMm: number;
}

export default function HpglPanel({
  svgText,
  fileName,
  optimizePipeline,
  quantizationMm,
}: HpglPanelProps) {
  const devices = useMemo(() => getPlotterList(), []);
  const [device, setDevice] = useState("hp7475a");
  const papers = useMemo(
    () => getPlotterConfig(device)?.paperConfigs.map((p) => p.name) ?? [],
    [device]
  );
  const [paper, setPaper] = useState("a4");
  const [landscape, setLandscape] = useState(false);
  const [center, setCenter] = useState(true);
  const [fitToPage, setFitToPage] = useState(true);
  const [info, setInfo] = useState<string[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const [hpglError, setHpglError] = useState<string | null>(null);
  const { busy, run } = useExecute();

  const selectDevice = (name: string) => {
    setDevice(name);
    const list = getPlotterConfig(name)?.paperConfigs.map((p) => p.name) ?? [];
    setPaper(list[0] ?? "");
  };

  const exportHpgl = async () => {
    if (!svgText) return;
    setHpglError(null);
    setInfo([]);
    setPreview(null);
    try {
      // always start from a fresh parse: execute() and writeHpgl transforms
      // must never see an already-mutated document
      const fresh: Document = readMultilayerSvg(svgText, quantizationMm * PX_PER_MM);
      const pipeline = [optimizePipeline, fitToPage ? `layout ${paper}` : ""]
        .filter(Boolean)
        .join(" ");
      const doc = pipeline ? await run(pipeline, fresh) : fresh;
      if (!doc) return;

      const { hpgl, info: infoLines } = writeHpgl(doc, {
        pageSize: paper,
        device,
        landscape,
        center,
      });
      setInfo(infoLines);
      setPreview(hpgl);
      downloadText(fileName.replace(/\.svg$/i, "") + ".hpgl", hpgl, "text/plain");
    } catch (err) {
      setHpglError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <details className="panel">
      <summary>HPGL export — drive a vintage pen plotter</summary>
      <div className="panel-body stack">
        <div className="row">
          <label className="row">
            device
            <select value={device} onChange={(e) => selectDevice(e.target.value)}>
              {devices.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label className="row">
            paper
            <select value={paper} onChange={(e) => setPaper(e.target.value)}>
              {papers.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="row">
            <input
              type="checkbox"
              checked={landscape}
              onChange={(e) => setLandscape(e.target.checked)}
            />
            landscape
          </label>
          <label className="row">
            <input
              type="checkbox"
              checked={center}
              onChange={(e) => setCenter(e.target.checked)}
            />
            center
          </label>
          <label className="row">
            <input
              type="checkbox"
              checked={fitToPage}
              onChange={(e) => setFitToPage(e.target.checked)}
            />
            fit to page first
          </label>
          <button className="primary" disabled={!svgText || busy} onClick={exportHpgl}>
            {busy ? "exporting…" : "export .hpgl"}
          </button>
        </div>

        <ErrorBanner error={hpglError} />
        {info.map((line, i) => (
          <div key={i} className="notice">
            plotter note: {line}
          </div>
        ))}
        {preview && (
          <div className="cli-block" style={{ whiteSpace: "pre-wrap" }}>
            {`${preview.length.toLocaleString()} bytes · first lines:\n`}
            {preview.slice(0, 180)}
            {preview.length > 180 ? "…" : ""}
          </div>
        )}
      </div>
    </details>
  );
}
