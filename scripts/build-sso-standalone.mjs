import { readFileSync, writeFileSync, existsSync } from 'fs';
import { resolve } from 'path';
import { execSync } from 'child_process';

const root = resolve(import.meta.dirname, '..');
const indexHtmlPath = resolve(root, 'index.html');
const originalIndexHtml = readFileSync(indexHtmlPath, 'utf8');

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

// Regex matching email/password & google signin block in index.html up to user-id-display
const loginBlockRegex = /<div class="space-y-3 sm:space-y-4 text-left mb-2">[\s\S]*?(?=\s*<p id="user-id-display")/;

try {
    console.log('📦 Preparing SSO Standalone Build...');
    const modifiedIndexHtml = originalIndexHtml.replace(loginBlockRegex, ssoLoginViewHtml);
    writeFileSync(indexHtmlPath, modifiedIndexHtml, 'utf8');

    console.log('⚡ Running Vite single-file build...');
    execSync('npx vite build --config vite.config.singlefile.js', { stdio: 'inherit' });

    console.log('🖼️ Inlining remaining assets...');
    const htmlPath = resolve(root, 'dist-single/index.html');
    let html = readFileSync(htmlPath, 'utf8');

    const MIME = {
        webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
        svg: 'image/svg+xml', gif: 'image/gif', ico: 'image/x-icon',
        mp4: 'video/mp4', vtt: 'text/vtt', json: 'application/json',
    };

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

    html = html.replace(/href="[^"]*manifest[^"]*\.json"/, () => {
        const uri = toDataUri('manifest.json') || toDataUri('/manifest.json');
        return uri ? `href="${uri}"` : 'href="#"';
    });

    // Write to standalone SSO targets
    const targets = [
        resolve(root, 'TrackerBuddy-standalone.html'),
        resolve(root, 'LoginModel_TrackerBuddy-standalone.html'),
        resolve(root, 'TrackerBuddy-SSO-standalone.html'),
        resolve('/Users/arunthomas/Downloads/LoginModel_TrackerBuddy-standalone.html')
    ];

    for (const targetPath of targets) {
        try {
            writeFileSync(targetPath, html);
            console.log(`  ✓ Written: ${targetPath}`);
        } catch (e) {
            console.warn(`  ⚠ Could not write to ${targetPath}:`, e.message);
        }
    }

    const sizeMB = (Buffer.byteLength(html) / (1024 * 1024)).toFixed(2);
    console.log(`✓ SSO Standalone ready! Size: ${sizeMB} MB`);

} finally {
    // Always restore index.html to original state
    writeFileSync(indexHtmlPath, originalIndexHtml, 'utf8');
    console.log('✓ Restored index.html to original state.');
}
