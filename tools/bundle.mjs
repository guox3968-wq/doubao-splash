import { readFile, mkdir, writeFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const folder = new URL('animation/',root);
const source = path => readFile(new URL(path, folder),'utf8');
let html = await source('index.html');
const png = await readFile(new URL('assets/logo.png',folder));
if (png.subarray(0,8).toString('hex') !== '89504e470d0a1a0a') throw Error('Invalid logo');
html = html.replace('assets/logo.png','data:image/png;base64,'+png.toString('base64'));
const css = await source('player.css');
html = html.replace('<link rel="stylesheet" href="player.css">',()=>'<style>'+css+'</style>');
for (const [tag, path] of html.matchAll(/<script src="([\w./-]+\.js)"><\/script>/g)) {
  if (path.includes('..')||path.startsWith('/')) throw Error('Non-local script');
  let js = await source(path);
  if(path==='vendor/three.min.js') js=(await source('vendor/three.LICENSE.txt')).replace(/^/gm,'// ')+'\n'+js;
  html=html.replace(tag,()=>'<script>\n'+js.replace(/<(?=\/script\b|!--)/gi,'\\x3c')+'\n</script>');
}
html=html.replaceAll("'self' 'unsafe-inline'", "'unsafe-inline'");
if (/\b(?:src|href)\s*=\s*["'](?!data:|#)/i.test(html) || !html.includes("send('started')")) throw Error('Bundle incomplete');
await mkdir(new URL('build/',root),{recursive:true});
await writeFile(new URL('build/splash.html',root),html);
console.log('Embedded offline splash',Buffer.byteLength(html),'bytes');
