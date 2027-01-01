import fs from 'node:fs';
import path from 'node:path';

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const outDir = path.resolve(process.cwd(), 'backups', `v5-manual-${stamp}`);
fs.mkdirSync(outDir, { recursive: true });

for (const item of ['src', 'server.ts', 'package.json', '.env.example', 'tsconfig.json', 'nexora-v5/database']) {
  const srcPath = path.resolve(process.cwd(), item);
  if (!fs.existsSync(srcPath)) continue;
  const destPath = path.join(outDir, path.basename(item));
  fs.cpSync(srcPath, destPath, { recursive: true });
}

console.log(`NEXORA V5 backup snapshot saved to ${outDir}`);
