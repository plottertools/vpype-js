import { useState } from "react";

/** Monospace command block with a copy button (the "teaching moment" card). */
export default function CliCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command.replace(/ \\\n\s*/g, " "));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable; ignore
    }
  };

  return (
    <div className="cli-block">
      <button className="copy-btn" onClick={copy}>
        {copied ? "copied ✓" : "copy"}
      </button>
      <span className="prompt">$ </span>
      {command}
    </div>
  );
}
