import * as THREE from "three";

/**
 * NDS: KitLoom's binary 3D garment format.
 *
 * A .nds file holds every printable part of one jersey (front, back, sides, sleeves, collar) as
 * compact, quantised geometry, compressed (deflate) and encrypted (AES-GCM, 256-bit). The browser
 * only ever receives these files, never the model generator, and they don't open in Blender,
 * three.js editors or online GLB viewers: only NDSLoader with the right key can read them.
 *
 * Layout (little-endian):
 *   0   4  magic "NDS1"
 *   4   2  format version (1)
 *   6   2  flags: 1 = deflate, 2 = AES-GCM
 *   8  12  IV (AES-GCM nonce)
 *   20  4  payload length
 *   24  …  payload = encrypt(deflate(body))
 * body:
 *   u32 header length, header JSON (parts, counts, quantisation ranges, meta), then per part,
 *   each block padded to 4 bytes:
 *   positions u16×3, normals i16×2 (octahedral), uvs u16×2, AO u8 (optional), indices u16|u32.
 *
 * Note: the decryption key has to reach the browser for the jersey to be drawn, so this stops
 * casual copying and reuse of the files (download, import elsewhere); it can't stop someone who
 * reverse-engineers the app. Use a different key per client (NEXT_PUBLIC_KITLOOM_MODEL_KEY).
 */

export const NDS_MAGIC = "NDS1";
export const NDS_VERSION = 1;
const FLAG_DEFLATE = 1;
const FLAG_AES = 2;

export type NdsPartHeader = {
  id: string;
  count: number;
  indexCount: number;
  index32: boolean;
  pos: [number, number, number, number, number, number]; // min xyz, max xyz
  uv: [number, number, number, number]; // min u v, max u v
  ao: boolean;
};
export type NdsHeader = { parts: NdsPartHeader[]; meta: Record<string, unknown> };

/* ---------------- key, compression ---------------- */

async function keyFrom(secret: string, usage: KeyUsage[]) {
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`kitloom-nds:${secret}`));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, usage);
}

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([data as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/* ---------------- encoding (build time) ---------------- */

function octEncode(x: number, y: number, z: number): [number, number] {
  const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let u = x / l, v = y / l;
  if (z < 0) {
    const ou = u;
    u = (1 - Math.abs(v)) * Math.sign(ou || 1);
    v = (1 - Math.abs(ou)) * Math.sign(v || 1);
  }
  return [Math.round(u * 32767), Math.round(v * 32767)];
}

function octDecode(a: number, b: number, out: number[], o: number) {
  let x = a / 32767, y = b / 32767;
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) {
    const ox = x;
    x = (1 - Math.abs(y)) * Math.sign(ox || 1);
    y = (1 - Math.abs(ox)) * Math.sign(y || 1);
  }
  const l = Math.hypot(x, y, z) || 1;
  out[o] = x / l;
  out[o + 1] = y / l;
  out[o + 2] = z / l;
}

const pad4 = (n: number) => (n + 3) & ~3;

/** Encodes indexed geometries (position, normal, uv, optional color) into an .nds file. */
export async function encodeNDS(parts: Record<string, THREE.BufferGeometry>, secret: string, meta: Record<string, unknown> = {}) {
  const headers: NdsPartHeader[] = [];
  const blocks: Uint8Array[] = [];
  for (const [id, g] of Object.entries(parts)) {
    const P = g.attributes.position.array as Float32Array;
    const N = g.attributes.normal.array as Float32Array;
    const U = g.attributes.uv.array as Float32Array;
    const C = g.attributes.color?.array as Float32Array | undefined;
    const I = g.index!.array as ArrayLike<number>;
    const count = P.length / 3;
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.length; i++) {
      mn[i % 3] = Math.min(mn[i % 3], P[i]);
      mx[i % 3] = Math.max(mx[i % 3], P[i]);
    }
    const umn = [Infinity, Infinity], umx = [-Infinity, -Infinity];
    for (let i = 0; i < U.length; i++) {
      umn[i % 2] = Math.min(umn[i % 2], U[i]);
      umx[i % 2] = Math.max(umx[i % 2], U[i]);
    }
    const index32 = count > 65535;
    headers.push({ id, count, indexCount: I.length, index32, pos: [mn[0], mn[1], mn[2], mx[0], mx[1], mx[2]], uv: [umn[0], umn[1], umx[0], umx[1]], ao: !!C });

    const q = (v: number, a: number, b: number) => Math.round(((v - a) / (b - a || 1)) * 65535);
    const pos = new Uint16Array(count * 3);
    for (let i = 0; i < P.length; i++) pos[i] = q(P[i], mn[i % 3], mx[i % 3]);
    const nrm = new Int16Array(count * 2);
    for (let v = 0; v < count; v++) [nrm[v * 2], nrm[v * 2 + 1]] = octEncode(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]);
    const uv = new Uint16Array(count * 2);
    for (let i = 0; i < U.length; i++) uv[i] = q(U[i], umn[i % 2], umx[i % 2]);
    blocks.push(new Uint8Array(pos.buffer), new Uint8Array(nrm.buffer), new Uint8Array(uv.buffer));
    if (C) {
      const ao = new Uint8Array(count);
      for (let v = 0; v < count; v++) ao[v] = Math.round(Math.min(1, Math.max(0, C[v * 3])) * 255);
      blocks.push(ao);
    }
    blocks.push(new Uint8Array((index32 ? Uint32Array.from(I) : Uint16Array.from(I)).buffer));
  }
  const header = new TextEncoder().encode(JSON.stringify({ parts: headers, meta } satisfies NdsHeader));
  let size = 4 + pad4(header.length);
  for (const b of blocks) size += pad4(b.length);
  const body = new Uint8Array(size);
  new DataView(body.buffer).setUint32(0, header.length, true);
  body.set(header, 4);
  let o = 4 + pad4(header.length);
  for (const b of blocks) {
    body.set(b, o);
    o += pad4(b.length);
  }

  const packed = await pipe(body, new CompressionStream("deflate-raw"));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyFrom(secret, ["encrypt"]), packed));
  const file = new Uint8Array(24 + sealed.length);
  file.set(new TextEncoder().encode(NDS_MAGIC), 0);
  const dv = new DataView(file.buffer);
  dv.setUint16(4, NDS_VERSION, true);
  dv.setUint16(6, FLAG_DEFLATE | FLAG_AES, true);
  file.set(iv, 8);
  dv.setUint32(20, sealed.length, true);
  file.set(sealed, 24);
  return file;
}

/* ---------------- decoding (browser) ---------------- */

export async function decodeNDS(buffer: ArrayBuffer, secret: string) {
  const bytes = new Uint8Array(buffer);
  if (new TextDecoder().decode(bytes.subarray(0, 4)) !== NDS_MAGIC) throw new Error("Not an NDS file");
  const dv = new DataView(buffer);
  const version = dv.getUint16(4, true);
  if (version > NDS_VERSION) throw new Error(`NDS version ${version} is newer than this loader`);
  const flags = dv.getUint16(6, true);
  const iv = bytes.slice(8, 20);
  const len = dv.getUint32(20, true);
  let body: Uint8Array = bytes.subarray(24, 24 + len);
  if (flags & FLAG_AES) {
    try {
      body = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await keyFrom(secret, ["decrypt"]), body as BufferSource));
    } catch {
      throw new Error("NDS: wrong key or damaged file");
    }
  }
  if (flags & FLAG_DEFLATE) body = await pipe(body, new DecompressionStream("deflate-raw"));

  const bdv = new DataView(body.buffer, body.byteOffset, body.byteLength);
  const hLen = bdv.getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(body.subarray(4, 4 + hLen))) as NdsHeader;
  let o = body.byteOffset + 4 + pad4(hLen);
  const take = <T>(ctor: { new (b: ArrayBuffer, off: number, n: number): T; BYTES_PER_ELEMENT: number }, n: number) => {
    // copy to an aligned buffer, then view it
    const bytesN = n * ctor.BYTES_PER_ELEMENT;
    const copy = body.buffer.slice(o, o + bytesN) as ArrayBuffer;
    o += pad4(bytesN);
    return new ctor(copy, 0, n);
  };

  const parts: Record<string, THREE.BufferGeometry> = {};
  for (const h of header.parts) {
    const pos = take(Uint16Array, h.count * 3);
    const nrm = take(Int16Array, h.count * 2);
    const uvq = take(Uint16Array, h.count * 2);
    const ao = h.ao ? take(Uint8Array, h.count) : null;
    const idx = h.index32 ? take(Uint32Array, h.indexCount) : take(Uint16Array, h.indexCount);

    const P = new Float32Array(h.count * 3);
    for (let i = 0; i < P.length; i++) {
      const a = h.pos[i % 3], b = h.pos[3 + (i % 3)];
      P[i] = a + (pos[i] / 65535) * (b - a);
    }
    const N: number[] = new Array(h.count * 3);
    for (let v = 0; v < h.count; v++) octDecode(nrm[v * 2], nrm[v * 2 + 1], N, v * 3);
    const UV = new Float32Array(h.count * 2);
    for (let i = 0; i < UV.length; i++) {
      const a = h.uv[i % 2], b = h.uv[2 + (i % 2)];
      UV[i] = a + (uvq[i] / 65535) * (b - a);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(P, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(UV, 2));
    if (ao) {
      const C = new Float32Array(h.count * 3);
      for (let v = 0; v < h.count; v++) C[v * 3] = C[v * 3 + 1] = C[v * 3 + 2] = ao[v] / 255;
      g.setAttribute("color", new THREE.BufferAttribute(C, 3));
    }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    parts[h.id] = g;
  }
  return { parts, meta: header.meta };
}

/**
 * three.js-style loader for .nds files.
 *   const { parts } = await new NDSLoader().setKey(key).loadAsync("/models/male-round.nds");
 */
export class NDSLoader extends THREE.Loader<{ parts: Record<string, THREE.BufferGeometry>; meta: Record<string, unknown> }> {
  private key = "";

  setKey(key: string) {
    this.key = key;
    return this;
  }

  load(
    url: string,
    onLoad: (data: { parts: Record<string, THREE.BufferGeometry>; meta: Record<string, unknown> }) => void,
    onProgress?: (e: ProgressEvent) => void,
    onError?: (err: unknown) => void,
  ) {
    const loader = new THREE.FileLoader(this.manager);
    loader.setPath(this.path);
    loader.setResponseType("arraybuffer");
    loader.setRequestHeader(this.requestHeader);
    loader.setWithCredentials(this.withCredentials);
    loader.load(
      url,
      (buf) => {
        decodeNDS(buf as ArrayBuffer, this.key).then(onLoad, (e) => {
          if (onError) onError(e);
          else console.error(e);
          this.manager.itemError(url);
        });
      },
      onProgress,
      onError,
    );
  }

  parse(buffer: ArrayBuffer) {
    return decodeNDS(buffer, this.key);
  }
}
