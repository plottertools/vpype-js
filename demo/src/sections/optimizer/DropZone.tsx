import { useRef, useState } from "react";
import { execute, setSeed, writeSvg } from "vpype-js";

interface DropZoneProps {
  onLoad: (svgText: string, fileName: string) => void;
}

const SAMPLES = [
  { file: "multi_skull.svg", label: "skulls (dense)" },
  { file: "7k_lines.svg", label: "7k tiny lines" },
  { file: "300_beziers.svg", label: "300 béziers" },
];

export default function DropZone({ onLoad }: DropZoneProps) {
  const [over, setOver] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => onLoad(String(reader.result), file.name);
    reader.readAsText(file);
  };

  const loadSample = async (file: string, label: string) => {
    setLoading(label);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}samples/${file}`);
      onLoad(await res.text(), file);
    } finally {
      setLoading(null);
    }
  };

  const generate = async () => {
    setLoading("generate");
    try {
      // a deliberately messy file: shapes blown apart into segments in random order
      setSeed(Date.now() % 1_000_000);
      const doc = await execute(
        "random -n 60 -a 11cm 11cm repeat 8 circle '%4+_i*0.7%cm' 5.5cm '%0.4+_i*0.12%cm' end " +
          "splitall lineshuffle pagesize 12cmx12cm"
      );
      onLoad(writeSvg(doc, { setDate: false }), "generated-test.svg");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div
      className={`dropzone ${over ? "over" : ""}`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file) loadFile(file);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".svg,image/svg+xml"
        style={{ display: "none" }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) loadFile(file);
          e.target.value = "";
        }}
      />
      <div className="big">Drop your SVG here</div>
      <div className="sub">or click to browse — files never leave your browser</div>
      <div className="chip-row" onClick={(e) => e.stopPropagation()}>
        {SAMPLES.map((s) => (
          <button
            key={s.file}
            className="small"
            disabled={loading !== null}
            onClick={() => loadSample(s.file, s.label)}
          >
            {loading === s.label ? "loading…" : `sample: ${s.label}`}
          </button>
        ))}
        <button className="small" disabled={loading !== null} onClick={generate}>
          {loading === "generate" ? "generating…" : "✚ generate test file"}
        </button>
      </div>
    </div>
  );
}
