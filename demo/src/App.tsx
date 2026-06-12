import { useRef } from "react";

import HeroTitle from "./components/HeroTitle";
import GallerySection from "./sections/GallerySection";
import OptimizerSection from "./sections/OptimizerSection";
import PlaygroundSection, { type PlaygroundHandle } from "./sections/PlaygroundSection";

export default function App() {
  const playgroundRef = useRef<PlaygroundHandle>(null);

  return (
    <div className="page">
      <header className="masthead">
        <span>vpype-js · plotter svg toolkit</span>
        <span className="doc-no">worksheet nº 001 · browser edition</span>
      </header>

      <section className="hero">
        <div>
          <HeroTitle />
          <p className="hero-tagline">
            The plotter SVG toolkit, running entirely in your browser.{" "}
            <strong>Drop an SVG below to optimize it for plotting</strong> — merge
            and sort paths to slash pen-up travel — or compose generative plots
            with chained pipelines, Hershey text, and HPGL export.
          </p>
        </div>
        <aside className="hero-side">
          <div>
            <b>port of</b> vpype (python) · verified coordinate-exact
          </div>
          <div>
            <b>this headline</b> was drawn by the library: Hershey font{" "}
            <code>futural</code>, one polyline per pen stroke
          </div>
          <div>
            <b>install</b> <code>npm i vpype-js</code>
          </div>
        </aside>
      </section>

      <OptimizerSection />
      <PlaygroundSection ref={playgroundRef} />
      <GallerySection
        onOpenInPlayground={(pipeline) => playgroundRef.current?.openPipeline(pipeline)}
      />

      <footer className="footer">
        <span>
          vpype-js — MIT licensed, based on{" "}
          <a href="https://github.com/abey79/vpype">vpype</a> by Antoine Beyeler
        </span>
        <span>plot more, travel less ✚</span>
      </footer>
    </div>
  );
}
