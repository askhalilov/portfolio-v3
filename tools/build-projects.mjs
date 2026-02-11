import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

const src = join(root, 'data', 'projects.json');
const out = join(root, 'data', 'projects.js');

const raw = readFileSync(src, 'utf8');
const json = JSON.parse(raw);

const projects = Array.isArray(json.projects) ? json.projects : [];

const banner = `/* Auto-generated from data/projects.json */\n`;
const js = banner + `window.__PROJECTS__ = ${JSON.stringify(projects, null, 2)};\n`;

writeFileSync(out, js, 'utf8');
console.log(`✅ Generated: ${out} (projects: ${projects.length})`);
