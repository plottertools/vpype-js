import { useEffect, useRef, useState } from "react";
import { setSeed, writeSvg } from "vpype-js";

import SvgPreview from "../components/SvgPreview";
import { useExecute } from "../lib/runner";
import type { GalleryExample } from "./galleryExamples";

interface GalleryCardProps {
  example: GalleryExample;
  onOpenInPlayground: (pipeline: string, seed?: number) => void;
}

export default function GalleryCard({ example, onOpenInPlayground }: GalleryCardProps) {
  const [svg, setSvg] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const holderRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);
  const { busy, error, run } = useExecute();

  // defer execution until the card scrolls near the viewport
  useEffect(() => {
    const el = holderRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setVisible(true);
      },
      { rootMargin: "400px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || startedRef.current) return;
    startedRef.current = true;
    (async () => {
      setSeed(example.seed ?? 42);
      const doc = await run(example.pipeline);
      if (doc) {
        setSvg(writeSvg(doc, { colorMode: example.colorMode ?? "layer", setDate: false }));
      }
    })();
  }, [visible, example, run]);

  return (
    <div className="gallery-card" ref={holderRef}>
      <SvgPreview
        svg={svg}
        emptyText={error ? `error: ${error}` : busy ? "plotting…" : "…"}
      />
      <div className="mt">
        <div className="title">{example.title}</div>
        <div className="desc">{example.description}</div>
        <button
          className="small"
          onClick={() => onOpenInPlayground(example.pipeline, example.seed ?? 42)}
        >
          open in playground ↑
        </button>
        <div className="pipeline-snip" title={example.pipeline}>
          {example.pipeline}
        </div>
      </div>
    </div>
  );
}
