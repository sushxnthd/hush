import { readdir, readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {versionWebsiteAssets} from './version-website-assets.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await import('./write-product-site.mjs');
// Only the public website is copied to Pages.
const output = path.join(root, '.site-dist');
await rm(output, {recursive:true, force:true});
await mkdir(output, {recursive:true});
const routes = ['product','writing','changelog','demo','app','docs','company','start','support','security','privacy','terms','research','research/context-boundary','research/private-decisions','pricing','mcp','coding-agents','responsible-disclosure'];
for (const route of routes) {
  await mkdir(path.join(output,route),{recursive:true});
  await cp(path.join(root,route,'index.html'),path.join(output,route,'index.html'));
}
// Only assets used by the current product site ship. Historical replica scripts
// and encoded source packages remain in the repo, outside the published bundle.
await mkdir(path.join(output,'assets'),{recursive:true});
for(const item of ['fonts','vendor','tide','hush-logo.svg','favicon.svg','product-site.css','reference-site.css','reference-pages.css','product-site.js','workspace.css','workspace.js','workspace-core.js'])
  await cp(path.join(root,'assets',item),path.join(output,'assets',item),{recursive:true});
for (const filename of ['index.html','index.md','sitemap.xml','robots.txt','.nojekyll']) {
  await cp(path.join(root, filename), path.join(output, filename));
}
await versionWebsiteAssets(output);
const pageCount=(await readdir(output,{recursive:true})).filter(n=>n.endsWith('index.html')).length;
console.log(`Website built: ${pageCount} routes, assets versioned by content.`);
