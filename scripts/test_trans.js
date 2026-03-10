const https = require('https');

async function translateText(text, targetLang) {
    if (targetLang === 'en') return text;

    // Map internal codes to google translate codes
    const langMap = {
        'zh': 'zh-CN'
    };
    const lang = langMap[targetLang] || targetLang;

    return new Promise((resolve, reject) => {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${lang}&dt=t&q=${encodeURIComponent(text)}`;
        console.log(url);
        https.get(url, (res) => {
            let data = '';
            res.on('data', (chunk) => { data += chunk; });
            res.on('end', () => {
                try {
                    console.log(data);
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
translateText("EXPECTED / DAY", "es").then(console.log);
