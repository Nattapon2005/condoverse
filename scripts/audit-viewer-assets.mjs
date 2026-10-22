import { stat, mkdir, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const base = 'http://127.0.0.1:3000';
const publicRoot = resolve('public');
const slugs = ['the-sky-vertex-sukhumvit', 'nimman-garden-residence', 'the-straits', 'aoyama-house', 'seoul-garden'];
const rows = [];
for (const slug of slugs) {
  const response = await fetch(`${base}/api/projects/${slug}`);
  if (!response.ok) throw new Error(`${slug}: HTTP ${response.status}`);
  const project = await response.json();
  const urls = [...new Set([project.overview?.url, ...project.buildings.map(b => b.modelAsset?.url)].filter(Boolean))];
  const assets = [];
  for (const url of urls) {
    const pathname = decodeURIComponent(new URL(url, base).pathname);
    const path = resolve(publicRoot, `.${pathname}`);
    if (!path.startsWith(publicRoot + sep)) throw new Error('Asset outside public directory');
    const { size } = await stat(path);
    assets.push({ url, bytes: size, megabytes: +(size / 1e6).toFixed(2), idealTransferSecondsAt8Mbps: +(size / 1e6).toFixed(2) });
  }
  rows.push({ slug, assets });
}
const report = { checkedAt: new Date().toISOString(), note: 'File sizes from active API mappings. Transfer estimates are arithmetic at 8 Mbps, excluding latency, parsing and rendering; not measured device timings.', projects: rows };
await mkdir('artifacts/verification-viewer-2026-10-12', { recursive: true });
await writeFile('artifacts/verification-viewer-2026-10-12/asset-audit.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
