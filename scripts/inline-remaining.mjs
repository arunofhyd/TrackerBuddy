// scripts/inline-remaining.js
// Post-build step: inline every asset that vite-plugin-singlefile leaves external
// (static <img> tags, the lazy splash video, favicons, and the PWA manifest)
// so dist-single/index.html is 100% self-contained.
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { resolve } from 'path';

const root = resolve(import.meta.dirname, '..');
const htmlPath = resolve(root, 'dist-single/index.html');
let html = readFileSync(htmlPath, 'utf8');

const MIME = {
  webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  svg: 'image/svg+xml', gif: 'image/gif', ico: 'image/x-icon',
  mp4: 'video/mp4', vtt: 'text/vtt', json: 'application/json',
};

// Resolve an asset referenced in the HTML to a file on disk.
// Built assets live in dist-single/assets/ or public/assets/ (originals).
function findAsset(file) {
  const candidates = [
    resolve(root, 'dist-single', file.replace(/^\.?\//, '')),
    resolve(root, 'public', file.replace(/^\.?\//, '')),
    resolve(root, file.replace(/^\.?\//, '')),
  ];
  return candidates.find(existsSync);
}

function toDataUri(file) {
  const path = findAsset(file);
  if (!path) { console.warn('  ⚠ not found:', file); return null; }
  const ext = path.split('.').pop().toLowerCase();
  const mime = MIME[ext] || 'application/octet-stream';
  return `data:${mime};base64,${readFileSync(path).toString('base64')}`;
}

// Collect every asset reference: src/href="...assets/..." and data-video-src="..."
const refRegex = /(?:src|href|data-video-src)="((?:\.?\/)?assets\/[^"]+)"/g;
const refs = new Set();
let m;
while ((m = refRegex.exec(html)) !== null) refs.add(m[1]);

let inlined = 0;
for (const ref of refs) {
  const dataUri = toDataUri(ref);
  if (dataUri) {
    html = html.split(`"${ref}"`).join(`"${dataUri}"`);
    inlined++;
  }
}

// Inline the PWA manifest (any leftover manifest href)
html = html.replace(/href="[^"]*manifest[^"]*\.json"/, () => {
  const uri = toDataUri('manifest.json') || toDataUri('/manifest.json');
  return uri ? `href="${uri}"` : 'href="#"';
});

writeFileSync(htmlPath, html);

// Also drop a cleanly-named copy in the project root so it's easy to find/share.
const shareablePath = resolve(root, 'TrackerBuddy-standalone.html');
writeFileSync(shareablePath, html);

const sizeMB = (Buffer.byteLength(html) / (1024 * 1024)).toFixed(2);
console.log(`✓ Inlined ${inlined} asset reference(s) + manifest. Final size = ${sizeMB} MB`);
console.log(`✓ Shareable file ready: TrackerBuddy-standalone.html`);
