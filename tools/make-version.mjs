// 폰에 저장할 파일 목록과 지문을 version.json에 적는다. 앱 파일을 고치면 커밋 전에 실행: node tools/make-version.mjs
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const sha = (x) => createHash('sha256').update(x).digest('hex');

export function buildFiles() {
  const inDir = (dir) => readdirSync(root + dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? inDir(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  const paths = ['index.html', 'manifest.webmanifest', ...['css', 'js', 'assets'].flatMap(inDir)].sort();
  return Object.fromEntries(paths.map((p) => [p, sha(p.endsWith('.png') ? readFileSync(root + p) : readFileSync(root + p, 'utf8').replace(/\r\n/g, '\n'))]));
}
export const contentId = (files) => sha(JSON.stringify(files)).slice(0, 8);

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const files = buildFiles(); const d = new Date(); const p = (n) => String(n).padStart(2, '0');
  const version = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${contentId(files)}`;
  writeFileSync(`${root}version.json`, `${JSON.stringify({ version, files }, null, 1)}\n`);
  console.log(version, Object.keys(files).length);
}
