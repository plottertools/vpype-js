/** Shareable playground URLs: #p=<base64url(pipeline)>&cm=<colorMode>&seed=<n> */

export interface ShareState {
  pipeline: string;
  colorMode: string;
  seed: number;
}

const COLOR_MODES = ["default", "layer", "path", "none"];
const MAX_PIPELINE_BYTES = 8192;

function base64UrlEncode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(encoded: string): string {
  const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeShare(state: ShareState): string {
  const params = new URLSearchParams();
  params.set("p", base64UrlEncode(state.pipeline));
  if (state.colorMode !== "layer") params.set("cm", state.colorMode);
  if (state.seed !== 42) params.set("seed", String(state.seed));
  return "#" + params.toString();
}

export function decodeShare(hash: string): ShareState | null {
  try {
    if (!hash || hash.length < 2 || hash.length > MAX_PIPELINE_BYTES * 2) return null;
    const params = new URLSearchParams(hash.replace(/^#/, ""));
    const encoded = params.get("p");
    if (!encoded) return null;
    const pipeline = base64UrlDecode(encoded);
    if (!pipeline || pipeline.length > MAX_PIPELINE_BYTES) return null;

    const cm = params.get("cm") ?? "layer";
    const seedRaw = Number(params.get("seed") ?? "42");
    return {
      pipeline,
      colorMode: COLOR_MODES.includes(cm) ? cm : "layer",
      seed: Number.isInteger(seedRaw) ? seedRaw : 42,
    };
  } catch {
    return null;
  }
}
