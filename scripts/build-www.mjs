// Copies the web app into www/ for the iPhone app (Capacitor's webDir).
import { cpSync, rmSync, mkdirSync } from 'node:fs';
const files = ['index.html', 'manifest.webmanifest', 'css', 'js', 'icons', 'fonts'];
rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const f of files) cpSync(f, `www/${f}`, { recursive: true });
console.log('www/ ready');
