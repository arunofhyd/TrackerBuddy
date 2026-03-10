const fs = require('fs');
const path = require('path');
const https = require('https');

// A simple utility to translate strings using google translate API (free endpoint).
// This is synchronous and rate-limit sensitive, but since we just need ~4 keys for 19 languages,
// it should be fast enough.
async function translateText(text, targetLang) {
    if (targetLang === 'en') return text;

    // Map internal codes to google translate codes
    const langMap = {
        'zh': 'zh-CN'
    };
    const lang = langMap[targetLang] || targetLang;

    return new Promise((resolve, reject) => {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${lang}&dt=t&q=${encodeURIComponent(text)}`;
        https.get(url, (res) => {
            let data = '';
            res.on('data', (chunk) => { data += chunk; });
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    if (json && json[0] && json[0][0] && json[0][0][0]) {
                        resolve(json[0][0][0]);
                    } else {
                        resolve(text); // Fallback
                    }
                } catch (e) {
                    console.error('Error parsing response for', lang, e);
                    resolve(text); // Fallback
                }
            });
        }).on('error', (err) => {
            console.error('Request error for', lang, err);
            resolve(text); // Fallback
        });
    });
}

const localesDir = path.join(__dirname, 'public/assets/i18n');
const files = fs.readdirSync(localesDir).filter(f => f.endsWith('.json'));

const stringsToTranslate = {
    'expectedPerDay': 'EXPECTED / DAY',
    'pasteTip': 'Paste into cells with',
    'monthlyTotal': 'Monthly Total',
    'monthlyAvg': 'Monthly Avg',
    'wkAvg': 'Wk Avg'
};

async function processLocales() {
    for (const file of files) {
        const lang = file.replace('.json', '');
        console.log(`Processing ${lang}...`);

        const filePath = path.join(localesDir, file);
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

        if (!data.tog) {
            data.tog = {};
        }

        for (const [key, text] of Object.entries(stringsToTranslate)) {
            // we will translate the text to the target lang
            const translated = await translateText(text, lang);
            data.tog[key] = translated;

            // To be safe, wait a little bit
            await new Promise(r => setTimeout(r, 200));
        }

        fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n');
    }
    console.log('Done!');
}

processLocales();
