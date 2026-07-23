import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sitemapPath = path.resolve(__dirname, '../public/sitemap.xml');

try {
  const today = new Date().toISOString().split('T')[0];
  if (fs.existsSync(sitemapPath)) {
    let content = fs.readFileSync(sitemapPath, 'utf8');
    content = content.replace(/<lastmod>.*?<\/lastmod>/g, `<lastmod>${today}</lastmod>`);
    fs.writeFileSync(sitemapPath, content, 'utf8');
    console.log(`[sitemap] Updated lastmod date to ${today} in public/sitemap.xml`);
  } else {
    console.warn(`[sitemap] sitemap.xml not found at ${sitemapPath}`);
  }
} catch (err) {
  console.error('[sitemap] Failed to update sitemap lastmod:', err);
}
