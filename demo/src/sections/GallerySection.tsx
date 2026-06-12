import Section from "../components/Section";
import GalleryCard from "./GalleryCard";
import { GALLERY_EXAMPLES } from "./galleryExamples";

interface GallerySectionProps {
  onOpenInPlayground: (pipeline: string, seed?: number) => void;
}

export default function GallerySection({ onOpenInPlayground }: GallerySectionProps) {
  return (
    <Section
      no="03"
      title="Example gallery"
      sub="every drawing plotted live by vpype-js"
      description={
        <>
          Each card below is generated in your browser when it scrolls into view —
          nothing is pre-rendered. Open any of them in the playground and start
          tweaking.
        </>
      }
      id="gallery"
    >
      <div className="gallery-grid">
        {GALLERY_EXAMPLES.map((example) => (
          <GalleryCard
            key={example.id}
            example={example}
            onOpenInPlayground={onOpenInPlayground}
          />
        ))}
      </div>
    </Section>
  );
}
