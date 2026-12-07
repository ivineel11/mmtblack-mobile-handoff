// Bundles dist/ into one self-contained HTML file (dist/preview.html) for sharing as a
// single page: CSS and JS inlined, every /assets and /fonts reference turned into a data URI.
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath, not .pathname: a folder name with spaces (the Mac's "Docs - Vin's M2 Pro MBP") stays readable
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const pub = fileURLToPath(new URL('../public/', import.meta.url));
const MIME = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mp4': 'video/mp4' };

const dataUri = (rel) => {
  const file = join(pub, rel);
  if (!existsSync(file) || !statSync(file).isFile()) return null;
  return `data:${MIME[extname(file)] || 'application/octet-stream'};base64,${readFileSync(file).toString('base64')}`;
};
const inlineRefs = (text) =>
  text.replace(/\/(assets\/icons\/[\w@.-]+|assets\/logo\/[\w@.-]+|assets\/benefits\/[\w@.-]+|assets\/backdrop\/[\w@.-]+|assets\/tier-[\w@.-]+|fonts\/[\w.-]+|gem\/[\w@.-]+)/g, (m, rel) => dataUri(rel) ?? m);

let html = readFileSync(join(dist, 'index.html'), 'utf8');
html = html.replace(/<link rel="preload"[^>]*>\s*/g, '');
// The Home Screen manifest and icon only work when served; the single file drops them
html = html.replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>\s*/g, '');
html = html.replace(/<link rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"[^>]*>/, (_, p) => `<style>${inlineRefs(readFileSync(join(dist, p), 'utf8'))}</style>`);
html = html.replace(/<script type="module"[^>]*src="\/(assets\/[^"]+\.js)"[^>]*><\/script>/, (_, p) => {
  const js = inlineRefs(readFileSync(join(dist, p), 'utf8')).replace(/<\/script/g, '<\\/script');
  return `<script type="module">${js}</script>`;
});
writeFileSync(join(dist, 'preview.html'), html);
console.log('preview.html', (html.length / 1024).toFixed(0), 'KB');

// Artifact fragment: the publisher adds the document skeleton, so keep only the title,
// styles, mount point and script.
const title = '<title>MMTBLACK Mobile Landing</title>';
const styles = [...html.matchAll(/<style>[\s\S]*?<\/style>/g)].map((m) => m[0]).join('\n');
const script = html.match(/<script type="module">[\s\S]*<\/script>/)[0];
// The page sets its own theme (src/theme.ts) before it renders; the frame's background follows it
const page = `${title}\n<style>html,body{background:#f7f6f3;color-scheme:light}html[data-theme=dark],html[data-theme=dark] body{background:#0e0d0b;color-scheme:dark}</style>\n${styles}\n<div id="root"></div>\n${script}\n`;
writeFileSync(join(dist, 'artifact.html'), page);
console.log('artifact.html', (page.length / 1024).toFixed(0), 'KB');
