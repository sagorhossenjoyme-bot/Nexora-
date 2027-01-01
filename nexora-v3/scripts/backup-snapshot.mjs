import fs from 'node:fs';
import path from 'node:path';

const backupRoot = path.resolve(process.cwd(), 'backups');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const targetDir = path.join(backupRoot, `snapshot-${stamp}`);

fs.mkdirSync(targetDir, { recursive: true });

const filesToArchive = [
  'package.json',
  '.env.example',
  'firebase-blueprint.json',
  'firestore.rules',
  'security_spec.md',
  'nexora-v3/database/001-production-schema.sql',
];

const copied = [];
for (const rel of filesToArchive) {
  const src = path.resolve(process.cwd(), rel);
  if (fs.existsSync(src)) {
    const dest = path.join(targetDir, path.basename(rel));
    fs.copyFileSync(src, dest);
    copied.push(rel);
  }
}

const manifest = {
  createdAt: new Date().toISOString(),
  platform: process.platform,
  nodeVersion: process.version,
  filesBackedUp: copied,
};

fs.writeFileSync(path.join(targetDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
console.log(`Backup snapshot created at ${targetDir}`);
