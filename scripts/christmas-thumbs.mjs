/**
 * Renders the small pictures in the Christmas tree picker from the 3D pieces
 * themselves, so the picker always matches the tree. Re-run after changing
 * components/christmas/ornaments.ts.
 *
 * Usage:  npm run dev   (in another terminal)
 *         node scripts/christmas-thumbs.mjs [http://localhost:3000]
 */
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const base = process.argv[2] ?? 'http://localhost:3000';
const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'public/asset/christmas/items');
mkdirSync(out, { recursive: true });

const data = readFileSync(path.join(root, 'lib/christmas-data.ts'), 'utf8');
const ids = [...data.matchAll(/\{ id: '([\w-]+)', name: '[^']*', kind:/g)].map((m) => m[1]);
const jobs = [
  ...ids.map((id) => ['item', id, id]),
  ['pot', 'burlap|velvet', 'wrap-burlap'],
  ['pot', 'white|velvet', 'wrap-white'],
  ['pot', 'burlap|velvet', 'ribbon-velvet'],
  ['pot', 'burlap|sheer', 'ribbon-sheer'],
  ['pot', 'burlap|twine', 'ribbon-twine'],
  ...['drops', 'burgundy', 'pine', 'kraft'].map((id) => ['box', id, `box-${id}`]),
];

const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.goto(`${base}/christmas`);
await page.waitForFunction(() => window.__tree);
const urls = await page.evaluate((j) => j.map(([kind, id]) => window.__tree.thumbnail(kind, id, 512)), jobs);
await browser.close();
await Promise.all(urls.map((u, i) =>
  sharp(Buffer.from(u.split(',')[1], 'base64')).resize(256).webp({ quality: 84 }).toFile(path.join(out, `${jobs[i][2]}.webp`))));
console.log(`${jobs.length} pictures written to ${path.relative(root, out)}`);
