// Loads VTracer (visioncortex, MIT or Apache-2.0), the engine that turns pixels into SVG shapes, and
// calls it. Runs inside the convert worker, never on the main thread.
//
// The npm package is made for Node, so this is its small JavaScript half written for a browser worker:
// the WebAssembly asks for a few helpers by name and keeps JavaScript values in a table of its own.
// The names end in a hash that changes with every release; only the part before it is matched here.

/** The choices we use, out of the ones in the package's index.d.ts */
export interface TraceOptions {
  preset?: "bw" | "poster" | "photo"
  clustering?: "color-cluster" | "bw"
  hierarchical?: "stacked" | "cutout"
  mode?: "polygon" | "spline"
  filterSpeckle?: number
  colorPrecision?: number
  layerDifference?: number
  cornerThreshold?: number
  simplify?: number
  pathPrecision?: number
  maxColors?: number
  optimize?: number
  binaryThreshold?: number
}

interface Exports {
  memory: WebAssembly.Memory
  vectorize_rgba(ptr: number, len: number, width: number, height: number, options: unknown): [number, number, number, number]
  __wbindgen_malloc(len: number, align: number): number
  __wbindgen_realloc(ptr: number, from: number, to: number, align: number): number
  __wbindgen_free(ptr: number, len: number, align: number): void
  __wbindgen_exn_store(index: number): void
  __externref_table_alloc(): number
  __externref_table_dealloc(index: number): void
  __wbindgen_externrefs: WebAssembly.Table
  __wbindgen_start(): void
}

let loading: Promise<Exports> | null = null

function load() {
  loading ??= start().catch((error) => {
    // don't keep a failed download around: the next picture tries again
    loading = null
    throw error
  })
  return loading
}

async function start(): Promise<Exports> {
  const response = await fetch("/codecs/vtracer.wasm")
  if (!response.ok) throw new TypeError(`fetch failed: vtracer ${response.status}`)
  const wasmModule = await WebAssembly.compile(await response.arrayBuffer())

  const held: { wasm?: Exports } = {}
  const wasm = () => held.wasm!
  const view = () => new DataView(wasm().memory.buffer)
  const text = (ptr: number, len: number) => new TextDecoder().decode(new Uint8Array(wasm().memory.buffer, ptr >>> 0, len >>> 0))
  /** writes a string into WebAssembly memory, and where it is at `out` */
  const giveText = (out: number, value: string | undefined) => {
    let ptr = 0
    let len = 0
    if (value !== undefined) {
      const bytes = new TextEncoder().encode(value)
      len = bytes.length
      ptr = wasm().__wbindgen_malloc(len, 1) >>> 0
      new Uint8Array(wasm().memory.buffer, ptr, len).set(bytes)
    }
    view().setInt32((out >>> 0) + 4, len, true)
    view().setInt32(out >>> 0, ptr, true)
  }
  /** runs something that may throw; the error is handed to the WebAssembly side */
  const guarded = <T>(work: () => T) => {
    try {
      return work()
    } catch (error) {
      const index = wasm().__externref_table_alloc()
      wasm().__wbindgen_externrefs.set(index, error)
      wasm().__wbindgen_exn_store(index)
      return null
    }
  }

  /* eslint-disable @typescript-eslint/no-explicit-any -- these are JavaScript values of any kind, passed through */
  const helpers: Record<string, (...args: any[]) => unknown> = {
    __wbg_Error: (ptr, len) => Error(text(ptr, len)),
    __wbg_Number: (value) => Number(value),
    __wbg_String: (out, value) => giveText(out, String(value)),
    __wbg___wbindgen_bigint_get_as_i64: (out, value) => {
      const is = typeof value === "bigint"
      view().setBigInt64((out >>> 0) + 8, is ? value : BigInt(0), true)
      view().setInt32(out >>> 0, is ? 1 : 0, true)
    },
    __wbg___wbindgen_boolean_get: (value) => (typeof value === "boolean" ? (value ? 1 : 0) : 0xffffff),
    __wbg___wbindgen_debug_string: (out, value) => giveText(out, String(value)),
    __wbg___wbindgen_in: (key, object) => key in object,
    __wbg___wbindgen_is_bigint: (value) => typeof value === "bigint",
    __wbg___wbindgen_is_function: (value) => typeof value === "function",
    __wbg___wbindgen_is_null: (value) => value === null,
    __wbg___wbindgen_is_object: (value) => typeof value === "object" && value !== null,
    __wbg___wbindgen_is_undefined: (value) => value === undefined,
    __wbg___wbindgen_jsval_eq: (a, b) => a === b,
    __wbg___wbindgen_jsval_loose_eq: (a, b) => a == b,
    __wbg___wbindgen_number_get: (out, value) => {
      const is = typeof value === "number"
      view().setFloat64((out >>> 0) + 8, is ? value : 0, true)
      view().setInt32(out >>> 0, is ? 1 : 0, true)
    },
    __wbg___wbindgen_string_get: (out, value) => giveText(out, typeof value === "string" ? value : undefined),
    __wbg___wbindgen_throw: (ptr, len) => {
      throw new Error(text(ptr, len))
    },
    __wbg_call: (fn, self) => guarded(() => fn.call(self)),
    __wbg_done: (step) => step.done,
    __wbg_get: (object, key) => guarded(() => Reflect.get(object, key)),
    __wbg_get_unchecked: (list, index) => list[index >>> 0],
    __wbg_get_with_ref_key: (object, key) => object[key],
    __wbg_instanceof_ArrayBuffer: (value) => value instanceof ArrayBuffer,
    __wbg_instanceof_Uint8Array: (value) => value instanceof Uint8Array,
    __wbg_isArray: (value) => Array.isArray(value),
    __wbg_isSafeInteger: (value) => Number.isSafeInteger(value),
    __wbg_iterator: () => Symbol.iterator,
    __wbg_length: (value) => value.length,
    __wbg_new: (value) => new Uint8Array(value),
    // two helpers share this name: one calls next(), the other only looks it up, so their full names are used
    __wbg_next_1cc2e4027cf9472d: (iterator) => guarded(() => iterator.next()),
    __wbg_next_a8b66715790d7b74: (iterator) => iterator.next,
    __wbg_prototypesetcall: (ptr, len, source) => new Uint8Array(wasm().memory.buffer, ptr >>> 0, len >>> 0).set(source),
    __wbg_value: (step) => step.value,
    __wbindgen_generic_0000000000000001: (ptr, len) => text(ptr, len),
    __wbindgen_generic_0000000000000002: (value) => BigInt.asUintN(64, value),
    __wbindgen_init_externref_table: () => {
      const table = wasm().__wbindgen_externrefs
      table.set(0, undefined)
      table.set(1024, undefined)
      table.set(1025, null)
      table.set(1026, true)
      table.set(1027, false)
    },
  }
  /* eslint-enable @typescript-eslint/no-explicit-any */

  const imports: Record<string, Record<string, WebAssembly.ImportValue>> = {}
  for (const { module, name } of WebAssembly.Module.imports(wasmModule)) {
    const helper = helpers[name] ?? helpers[name.replace(/_[0-9a-f]{16}$/, "")]
    if (!helper) throw new Error(`VTracer asks for something this loader doesn't know: ${name}`)
    ;(imports[module] ??= {})[name] = helper
  }
  const instance = await WebAssembly.instantiate(wasmModule, imports)
  held.wasm = instance.exports as unknown as Exports
  held.wasm.__wbindgen_start()
  return held.wasm
}

/** Traces raw pixels (4 bytes each: red, green, blue, see-through) and returns the SVG's text */
export async function tracePixels(pixels: Uint8ClampedArray, width: number, height: number, options: TraceOptions): Promise<string> {
  const wasm = await load()
  const ptr = wasm.__wbindgen_malloc(pixels.length, 1) >>> 0
  new Uint8Array(wasm.memory.buffer, ptr, pixels.length).set(pixels)
  const [at, length, errorIndex, failed] = wasm.vectorize_rgba(ptr, pixels.length, width, height, options)
  if (failed) {
    const error = wasm.__wbindgen_externrefs.get(errorIndex)
    wasm.__externref_table_dealloc(errorIndex)
    throw error
  }
  const svg = new TextDecoder().decode(new Uint8Array(wasm.memory.buffer, at >>> 0, length >>> 0))
  wasm.__wbindgen_free(at, length, 1)
  return svg
}
