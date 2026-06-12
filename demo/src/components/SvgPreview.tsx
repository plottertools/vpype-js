interface SvgPreviewProps {
  svg: string | null;
  label?: string;
  tag?: string;
  emptyText?: string;
}

/** A drawing on a white "sheet" with registration crosshairs. */
export default function SvgPreview({ svg, label, tag, emptyText }: SvgPreviewProps) {
  return (
    <div className="sheet">
      {(label || tag) && (
        <div className="sheet-label">
          <span>{label}</span>
          {tag && <span className="tag">{tag}</span>}
        </div>
      )}
      {svg ? (
        <div className="svg-holder" dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        <div className="svg-holder empty">{emptyText ?? "— no drawing —"}</div>
      )}
    </div>
  );
}
