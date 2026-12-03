// Copies the build in dist/ to the repository root, where GitHub Pages serves it.
import { cpSync, existsSync, rmSync, writeFileSync } from 'node:fs';

for (const path of ['index.html', 'assets', 'world']) {
  if (existsSync(path)) rmSync(path, { recursive: true });
  cpSync(`dist/${path}`, path, { recursive: true });
}
writeFileSync('.nojekyll', '');
console.log('Site copied to the repository root: commit index.html, assets/, world/ and push to main.');
