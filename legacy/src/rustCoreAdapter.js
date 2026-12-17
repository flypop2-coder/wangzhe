// Optional browser adapter for the Rust/WASM rules core.
// Build first with: npm run wasm:build

let wasmModule = null;
let core = null;

export async function initRustCore() {
  if (core) return core;
  const wasmBridgePath = "../rust-core/wasm_bridge/pkg/wasm_bridge.js";
  wasmModule = await import(/* @vite-ignore */ wasmBridgePath);
  await wasmModule.default();
  core = new wasmModule.WasmGameCore();
  return core;
}

export function getRustCore() {
  return core;
}

export function rustCoreReady() {
  return Boolean(core);
}
