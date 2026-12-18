// Builds Geopolitik for the web arcade (Spielhalle) and packs it as ZIP.
// Usage: npm run pack:spielhalle  →  neoncommand-spielhalle.zip
// Install:  php artisan spielhalle:install neon-command <path-to-zip> --title="Neon Command" --activate
import { build } from 'vite';
import { copyFileSync, readdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'dist-spielhalle');
const zip = resolve(root, 'neoncommand-spielhalle.zip');

await build({ root, mode: 'spielhalle', logLevel: 'warn' });

// The arcade uses cover.(jpg|png|webp) at the top of the package as title image
copyFileSync(resolve(root, 'public/img/startscreen.png'), resolve(out, 'cover.png'));

rmSync(zip, { force: true });
// tar -a writes a ZIP (bsdtar: built into Windows 10+ and macOS). On Windows use the system
// tar.exe explicitly: a GNU tar from Git Bash may come first in PATH and cannot write ZIPs.
const tar = process.platform === 'win32' ? resolve(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
// Name the entries (not ".") so paths in the ZIP have no "./" prefix: index.html sits at the top
execFileSync(tar, ['-a', '-c', '-f', zip, '-C', out, ...readdirSync(out)], { stdio: 'inherit' });
console.log(`ZIP fertig: ${zip}`);
