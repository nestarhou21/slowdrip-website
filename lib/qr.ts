/**
 * A small QR code maker for the table cards. It makes one kind only: version 3,
 * error correction M, which holds up to 42 characters and still scans with
 * about 15% of the code dirty or scratched.
 */
const SIZE = 29;
const DATA = 44;
const ECC = 26;

function gfMul(a: number, b: number) {
  let r = 0;
  for (; b; b >>= 1) {
    if (b & 1) r ^= a;
    a = (a << 1) ^ (a & 0x80 ? 0x11d : 0);
  }
  return r;
}

function errorCorrection(data: number[]) {
  let gen = [1];
  for (let i = 0, root = 1; i < ECC; i++, root = gfMul(root, 2)) {
    const next = [...gen, 0];
    gen.forEach((g, j) => { next[j + 1] ^= gfMul(g, root); });
    gen = next;
  }
  const rem = [...data, ...Array(ECC).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const lead = rem[i];
    gen.forEach((g, j) => { rem[i + j] ^= gfMul(g, lead); });
  }
  return rem.slice(data.length);
}

const MASKS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

/** Lower is easier to scan: long runs, solid blocks, finder lookalikes and imbalance cost points. */
function penalty(m: boolean[][]) {
  let score = 0;
  let dark = 0;
  const lines = [...m, ...m.map((_, c) => m.map((row) => row[c]))];
  for (const line of lines) {
    const s = line.map((v) => (v ? '1' : '0')).join('');
    for (const run of s.match(/0{5,}|1{5,}/g) ?? []) score += run.length - 2;
    for (const p of ['10111010000', '00001011101']) {
      for (let i = s.indexOf(p); i >= 0; i = s.indexOf(p, i + 1)) score += 40;
    }
  }
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (m[r][c]) dark++;
      if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) score += 3;
    }
  }
  return score + Math.floor(Math.abs((dark / SIZE ** 2) * 100 - 50) / 5) * 10;
}

/** The code as rows of dark (true) and light squares. */
export function qrMatrix(text: string): boolean[][] {
  const bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > 42) throw new Error('Text is too long for this QR code');

  let bits = '0100' + bytes.length.toString(2).padStart(8, '0') + bytes.map((b) => b.toString(2).padStart(8, '0')).join('') + '0000';
  bits = bits.slice(0, DATA * 8);
  const data = bits.match(/.{8}/g)!.map((b) => parseInt(b, 2));
  for (let pad = 0xec; data.length < DATA; pad ^= 0xec ^ 0x11) data.push(pad);
  const stream = [...data, ...errorCorrection(data)].map((b) => b.toString(2).padStart(8, '0')).join('');

  const grid: (boolean | null)[][] = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  const square = (r0: number, c0: number, radius: number, isDark: (ring: number) => boolean) => {
    for (let r = -radius; r <= radius; r++) {
      for (let c = -radius; c <= radius; c++) {
        if (grid[r0 + r]?.[c0 + c] !== undefined) grid[r0 + r][c0 + c] = isDark(Math.max(Math.abs(r), Math.abs(c)));
      }
    }
  };
  for (const [r, c] of [[3, 3], [3, SIZE - 4], [SIZE - 4, 3]]) square(r, c, 4, (ring) => ring !== 2 && ring !== 4);
  square(22, 22, 2, (ring) => ring !== 1);
  for (let i = 8; i < SIZE - 8; i++) grid[6][i] = grid[i][6] = i % 2 === 0;

  // Two copies of the format squares, filled in once the mask is known
  const formatSpots = Array.from({ length: 15 }, (_, i) => [
    i < 6 ? [8, i] : i < 8 ? [8, i + 1] : i === 8 ? [7, 8] : [14 - i, 8],
    i < 7 ? [SIZE - 1 - i, 8] : [8, SIZE - 15 + i],
  ]);
  formatSpots.flat().forEach(([r, c]) => { grid[r][c] = false; });
  grid[SIZE - 8][8] = true;

  const free: [number, number][] = [];
  for (let right = SIZE - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;
    for (let i = 0; i < SIZE; i++) {
      const r = up ? SIZE - 1 - i : i;
      for (const c of [right, right - 1]) if (grid[r][c] === null) free.push([r, c]);
    }
  }

  const candidates = MASKS.map((mask, id) => {
    const m = grid.map((row) => row.map(Boolean));
    free.forEach(([r, c], i) => { m[r][c] = (stream[i] === '1') !== mask(r, c); });
    // Level M is 00, so the five format bits are just the mask number
    let rem = id << 10;
    for (let b = 14; b >= 10; b--) if (rem & (1 << b)) rem ^= 0x537 << (b - 10);
    const format = ((id << 10) | rem) ^ 0x5412;
    formatSpots.forEach((spots, i) => spots.forEach(([r, c]) => { m[r][c] = !!(format & (1 << (14 - i))); }));
    return m;
  });
  return candidates.reduce((best, m) => (penalty(m) < penalty(best) ? m : best));
}

/** One SVG path for the dark squares, in a box of `qrBox` units with the quiet edge included. */
export const qrBox = SIZE + 8;
export function qrPath(text: string) {
  return qrMatrix(text)
    .flatMap((row, r) => row.map((dark, c) => (dark ? `M${c + 4} ${r + 4}h1v1h-1z` : '')))
    .join('');
}
