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

function translateText(text, targetLang) {
    if (targetLang === SOURCE_LANG) return Promise.resolve(text);
    if (typeof text !== 'string' || text.trim() === '') return Promise.resolve(text);

    const lang = langMap[targetLang] || targetLang;
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${lang}&dt=t&q=${encodeURIComponent(text)}`;

    return new Promise((resolve) => {
        https.get(url, (res) => {
            let data = '';
            res.on('data', (chunk) => { data += chunk; });
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    if (json && Array.isArray(json[0])) {
                        // Google may split long text into multiple segments — join them all.
                        const out = json[0].map(seg => (seg && seg[0]) ? seg[0] : '').join('');
                        resolve(out || text);
                    } else {
                        resolve(text);
                    }
                } catch (e) {
                    console.error('  parse error for', lang, e.message);
                    resolve(text); // fallback: keep English
                }
            });
        }).on('error', (err) => {
            console.error('  request error for', lang, err.message);
            resolve(text); // fallback: keep English
        });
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

    console.log(`\nDone! Translated ${grandTotal} value(s) across ${files.length} language file(s).`);
}

run();
