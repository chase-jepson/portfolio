import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [atlasDir, clientDir] = process.argv.slice(2);
if (!atlasDir || !clientDir) throw new Error('Usage: node scripts/about/make-map-dots.mjs <world-atlas folder> <topojson-client folder>');
const require = createRequire(import.meta.url);
const { feature } = require(join(clientDir, 'dist/topojson-client.js'));

const LEVELS = [
  ['americas', [-168, -2, -32, 72], 0.45, 'land-50m.json'],
  ['europe', [-12, 34, 32, 62], 0.22, 'land-50m.json'],
  ['mexico', [-120, 12, -84, 34], 0.18, 'land-10m.json'],
  ['west-coast', [-128, 30, -110, 50], 0.09, 'land-10m.json'],
  ['italy', [5, 36, 20, 48], 0.075, 'land-10m.json'],
  ['central-mexico', [-101.5, 17.8, -96.5, 21.5], 0.025, 'land-10m.json'],
  ['oregon', [-125, 43.5, -121, 46.5], 0.018, 'land-10m.json'],
  ['los-angeles', [-119.3, 33.2, -117.2, 34.6], 0.009, 'land-10m.json'],
];

const mercatorX = (lon) => (lon + 180) / 360;
const mercatorY = (lat) => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;
const round = (value) => Number(value.toFixed(7));

const cache = new Map();
function rings(file) {
  if (!cache.has(file)) {
    const topo = JSON.parse(readFileSync(join(atlasDir, file), 'utf8'));
    const polygons = feature(topo, topo.objects.land).features.flatMap(({ geometry }) =>
      geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates,
    );
    cache.set(file, polygons.flat().map((ring) => ring.map(([lon, lat]) => [mercatorX(lon), mercatorY(Math.max(-85, Math.min(85, lat)))])));
  }
  return cache.get(file);
}

function level([id, [west, south, east, north], cellDegrees, file]) {
  const cell = cellDegrees / 360;
  const x0 = mercatorX(west);
  const y0 = mercatorY(north);
  const columns = Math.round((mercatorX(east) - x0) / cell);
  const rowCount = Math.round((mercatorY(south) - y0) / cell);
  const near = rings(file).filter((ring) => {
    const ys = ring.map(([, y]) => y);
    const xs = ring.map(([x]) => x);
    return Math.max(...xs) >= x0 && Math.min(...xs) <= x0 + columns * cell && Math.max(...ys) >= y0 && Math.min(...ys) <= y0 + rowCount * cell;
  });
  const rows = [];
  for (let r = 0; r < rowCount; r++) {
    const y = y0 + (r + 0.5) * cell;
    const crossings = [];
    for (const ring of near) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > y !== yj > y) crossings.push(xi + ((y - yi) / (yj - yi)) * (xj - xi));
      }
    }
    crossings.sort((a, b) => a - b);
    const runs = [];
    for (let k = 0; k + 1 < crossings.length; k += 2) {
      const first = Math.max(0, Math.ceil((crossings[k] - x0) / cell - 0.5));
      const last = Math.min(columns - 1, Math.floor((crossings[k + 1] - x0) / cell - 0.5));
      if (last < first) continue;
      const previous = runs.at(-1);
      if (previous && previous[0] + previous[1] >= first) previous[1] = Math.max(previous[1], last - previous[0] + 1);
      else runs.push([first, last - first + 1]);
    }
    rows.push(runs.map(([start, length]) => `${start}.${length}`).join(' '));
  }
  const dots = rows.join(' ').split(' ').filter(Boolean).reduce((sum, run) => sum + Number(run.split('.')[1]), 0);
  console.log(`${id}: ${columns} x ${rowCount} cells, ${dots} dots`);
  return { id, x0: round(x0), y0: round(y0), cell: round(cell), columns, rows: rows.join('|') };
}

const out = fileURLToPath(new URL('../../src/components/about/map/dots.json', import.meta.url));
writeFileSync(out, `${JSON.stringify({ source: 'Natural Earth land, public domain, via world-atlas 2.0.2', levels: LEVELS.map(level) })}\n`);
console.log(`wrote ${out}`);
