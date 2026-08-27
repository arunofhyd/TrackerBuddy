const fs = require('fs');
const path = require('path');
const https = require('https');

// ---------------------------------------------------------------------------
// i18n SYNC + TRANSLATE
//
// Walks EVERY key in the English source file (en.json), at any nesting depth,
// and ensures all other language files contain a translation for each key.
// Only MISSING keys are translated (existing translations are preserved), so
// this is safe to run any time you add new English strings — it just fills the
// gaps. Uses the free Google Translate endpoint.
//
// Usage:  node scripts/translate.js            (fill only missing keys)
//         node scripts/translate.js --force     (re-translate everything)
// ---------------------------------------------------------------------------

const FORCE = process.argv.includes('--force');
const SOURCE_LANG = 'en';
const localesDir = path.join(__dirname, '..', 'public', 'assets', 'i18n');

// Map internal codes -> Google Translate codes where they differ
const langMap = { zh: 'zh-CN' };

const http2 = require('http2');

let h2Session = null;
function getH2Session() {
    if (!h2Session || h2Session.destroyed || h2Session.closed) {
        h2Session = http2.connect('https://translate.googleapis.com');
        h2Session.on('error', () => {
            try { h2Session.destroy(); } catch (e) {}
            h2Session = null;
        });
    }
    return h2Session;
}

function translateText(text, targetLang) {
    if (targetLang === SOURCE_LANG) return Promise.resolve(text);
    if (typeof text !== 'string' || text.trim() === '') return Promise.resolve(text);

    const lang = langMap[targetLang] || targetLang;

    // Protect template placeholders like {error}, {label}, {role}, {id}
    const vars = [];
    const maskedText = text.replace(/\{[a-zA-Z0-9_]+\}/g, (m) => {
        vars.push(m);
        return `___${vars.length - 1}___`;
    });

    const pathQuery = `/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(lang)}&dt=t&q=${encodeURIComponent(maskedText)}`;

    return new Promise((resolve) => {
        let session;
        try {
            session = getH2Session();
        } catch (e) {
            console.error('  session error for', lang, e.message);
            return resolve(text);
        }

        const req = session.request({
            ':path': pathQuery,
            'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
        });

        let data = '';
        req.on('data', (chunk) => { data += chunk; });
        req.on('end', () => {
            try {
                const json = JSON.parse(data);
                if (json && Array.isArray(json[0])) {
                    let out = json[0].map(seg => (seg && seg[0]) ? seg[0] : '').join('');
                    vars.forEach((v, i) => {
                        out = out.replace(new RegExp(`_+\\s*${i}\\s*_+`, 'g'), v);
                    });
                    resolve(out || text);
                } else {
                    resolve(text);
                }
            } catch (e) {
                console.error('  parse error for', lang, e.message);
                resolve(text);
            }
        });
        req.on('error', (err) => {
            console.error('  request error for', lang, err.message);
            resolve(text);
        });
        req.end();
    });
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Recursively collect every leaf key path in an object, e.g. "togHelp.title".
function collectPaths(obj, prefix = '') {
    const paths = [];
    for (const [key, val] of Object.entries(obj)) {
        const full = prefix ? `${prefix}.${key}` : key;
        if (val && typeof val === 'object' && !Array.isArray(val)) {
            paths.push(...collectPaths(val, full));
        } else {
            paths.push(full);
        }
    }
    return paths;
}

function getPath(obj, dotted) {
    return dotted.split('.').reduce((o, k) => (o && o[k] !== undefined) ? o[k] : undefined, obj);
}

function setPath(obj, dotted, value) {
    const keys = dotted.split('.');
    let cur = obj;
    for (let i = 0; i < keys.length - 1; i++) {
        if (!cur[keys[i]] || typeof cur[keys[i]] !== 'object') cur[keys[i]] = {};
        cur = cur[keys[i]];
    }
    cur[keys[keys.length - 1]] = value;
}

async function run() {
    const enPath = path.join(localesDir, `${SOURCE_LANG}.json`);
    const enData = JSON.parse(fs.readFileSync(enPath, 'utf8'));
    const allPaths = collectPaths(enData);
    console.log(`Source (${SOURCE_LANG}.json) has ${allPaths.length} keys.`);

    const files = fs.readdirSync(localesDir)
        .filter(f => f.endsWith('.json') && f !== `${SOURCE_LANG}.json`);

    let grandTotal = 0;

    for (const file of files) {
        const lang = file.replace('.json', '');
        const filePath = path.join(localesDir, file);
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

        // Find keys that are missing (or all, if --force)
        const todo = allPaths.filter(p => {
            const existing = getPath(data, p);
            return FORCE || existing === undefined || existing === '';
        });

        if (todo.length === 0) {
            console.log(`✓ ${lang}: up to date`);
            continue;
        }

        console.log(`→ ${lang}: translating ${todo.length} key(s)...`);
        for (const p of todo) {
            const src = getPath(enData, p);
            const translated = await translateText(src, lang);
            setPath(data, p, translated);
            grandTotal++;
            await sleep(200); // be gentle on the endpoint
        }

        fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n');
        console.log(`  saved ${file}`);
    }

    if (h2Session && !h2Session.destroyed) {
        h2Session.close();
    }
    console.log(`\nDone! Translated ${grandTotal} value(s) across ${files.length} language file(s).`);
}

run();
