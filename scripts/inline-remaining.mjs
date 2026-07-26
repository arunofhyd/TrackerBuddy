// scripts/inline-remaining.mjs
// Post-build step: inline every asset that vite-plugin-singlefile leaves external
// (static <img> tags, the lazy splash video, favicons, and the PWA manifest)
// and apply the SSO Login Model to the standalone output HTML.
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { resolve } from 'path';

const root = resolve(import.meta.dirname, '..');
const htmlPath = resolve(root, 'dist-single/index.html');
let html = readFileSync(htmlPath, 'utf8');

// Replace standard email/password & google login block with SSO Login Model
const ssoLoginViewHtml = `                <div class="space-y-3 sm:space-y-4">
                    <button id="sso-signin-btn" onclick="window.showAppMessage('Coming Soon!', 'info'); return false;" class="w-full google-btn py-2 sm:py-3 px-3 sm:px-4 rounded-full flex items-center justify-center text-base sm:text-lg font-semibold transition-all duration-200 active:scale-95">
                        <img src="/assets/sso.webp" class="w-5 h-5 sm:w-6 sm:h-6 me-2 sm:me-3" alt="SSO icon">
                        <span>Sign in with SSO</span>
                    </button>
                    <button id="anon-continue-btn" class="w-full guest-btn py-2 px-3 sm:px-4 rounded-full text-base sm:text-lg font-semibold transition-all duration-200 active:scale-95">
                        <div class="flex flex-col items-center">
                            <span data-i18n="auth.continueAsGuest">Continue as Guest</span>
                            <span class="text-xs font-normal opacity-70 mt-1" data-i18n="auth.guestNote">(Saves data only on this device)</span>
                        </div>
                    </button>
                </div>`;

const loginBlockRegex = /<div class="space-y-3 sm:space-y-4 text-left mb-2">[\s\S]*?(?=\s*<p id="user-id-display")/;
html = html.replace(loginBlockRegex, ssoLoginViewHtml);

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

// Output to standalone targets
const standaloneTargets = [
  resolve(root, 'TrackerBuddy-standalone.html'),
  resolve(root, 'LoginModel_TrackerBuddy-standalone.html'),
  resolve(root, 'TrackerBuddy-SSO-standalone.html'),
  resolve('/Users/arunthomas/Downloads/LoginModel_TrackerBuddy-standalone.html')
];

for (const targetPath of standaloneTargets) {
  try {
    writeFileSync(targetPath, html);
  } catch (e) {
    console.warn(`  ⚠ Could not write to ${targetPath}:`, e.message);
  }
}

const sizeMB = (Buffer.byteLength(html) / (1024 * 1024)).toFixed(2);
console.log(`✓ Inlined ${inlined} asset reference(s) + manifest. Final size = ${sizeMB} MB`);
console.log(`✓ Shareable standalone files created in TrackerBuddy folder with SSO login model!`);
