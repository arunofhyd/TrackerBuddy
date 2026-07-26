import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const hookPath = path.resolve(__dirname, '../.git/hooks/pre-commit');
const hookContent = `#!/bin/sh
# Automatically update sitemap.xml lastmod date before every commit
node scripts/update-sitemap.mjs
git add public/sitemap.xml
`;

try {
  const gitDir = path.resolve(__dirname, '../.git');
  if (fs.existsSync(gitDir)) {
    const hooksDir = path.resolve(gitDir, 'hooks');
    if (!fs.existsSync(hooksDir)) {
      fs.mkdirSync(hooksDir, { recursive: true });
    }
    fs.writeFileSync(hookPath, hookContent, { mode: 0o755 });
    console.log('[git-hooks] Installed pre-commit hook for auto-updating sitemap.');
  }
} catch (err) {
  console.warn('[git-hooks] Failed to install pre-commit hook:', err.message);
}
