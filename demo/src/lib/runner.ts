import { useCallback, useRef, useState } from "react";
import { execute, type Document } from "vpype-js";

/**
 * Shared pipeline-execution hook. Runs on the main thread (vpype-js Documents
 * aren't structured-cloneable, so no worker); yields to the event loop first
 * so the busy indicator paints, and discards stale results when a newer run
 * has started (also makes StrictMode double-effects harmless).
 */
export function useExecute() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const runIdRef = useRef(0);

  const run = useCallback(
    async (pipeline: string | string[], doc?: Document): Promise<Document | null> => {
      const runId = ++runIdRef.current;
      setBusy(true);
      setError(null);
      // let the busy state paint before compute-bound work blocks the thread
      await new Promise((resolve) => setTimeout(resolve, 0));
      try {
        const result = await execute(pipeline, doc);
        if (runIdRef.current !== runId) return null; // stale
        return result;
      } catch (err) {
        if (runIdRef.current === runId) {
          setError(err instanceof Error ? err.message : String(err));
        }
        return null;
      } finally {
        if (runIdRef.current === runId) setBusy(false);
      }
    },
    []
  );

  return { busy, error, run, clearError: useCallback(() => setError(null), []) };
}
