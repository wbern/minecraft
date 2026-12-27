// Fetch the mods from Modrinth, check them, and pack them into one zip.
// Jars are already compressed, so they are stored as they are.
const table = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = table[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function record(signature, fields) {
  const size = 4 + fields.reduce((sum, [bytes]) => sum + bytes, 0);
  const view = new DataView(new ArrayBuffer(size));
  view.setUint32(0, signature, true);
  let at = 4;
  for (const [bytes, value] of fields) {
    if (bytes === 2) view.setUint16(at, value, true); else view.setUint32(at, value, true);
    at += bytes;
  }
  return new Uint8Array(view.buffer);
}

export function zip(files) {
  const body = [];
  const index = [];
  let offset = 0;
  for (const { name, bytes } of files) {
    const path = new TextEncoder().encode(name);
    // version, flags, method (stored), time, date (1 Jan 2026), crc, sizes, name length, extra length
    const shared = [[2, 20], [2, 0], [2, 0], [2, 0], [2, 0x5c21], [4, crc32(bytes)], [4, bytes.length], [4, bytes.length], [2, path.length], [2, 0]];
    const head = record(0x04034b50, shared);
    index.push(record(0x02014b50, [[2, 20], ...shared, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), path);
    body.push(head, path, bytes);
    offset += head.length + path.length + bytes.length;
  }
  const indexSize = index.reduce((sum, part) => sum + part.length, 0);
  const end = record(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, indexSize], [4, offset], [2, 0]]);
  return new Blob([...body, ...index, end], { type: 'application/zip' });
}

export async function fetchMods(mods, onProgress) {
  let done = 0;
  onProgress(0);
  return Promise.all(mods.map(async ({ file, url, sha512 }) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${file}: ${response.status}`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-512', bytes));
    const hex = [...hash].map((b) => b.toString(16).padStart(2, '0')).join('');
    if (hex !== sha512) throw new Error(`${file}: wrong checksum`);
    onProgress(++done);
    return { name: file, bytes };
  }));
}
