// Puts the page together: node docs/concept-2/build.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { rolldown } from 'rolldown';

const here = new URL('.', import.meta.url);
const bundle = await rolldown({ input: new URL('main.ts', here).pathname });
const { output } = await bundle.generate({ format: 'iife', minify: true });
const code = output[0].code.replaceAll('</script', '<\\/script').trim();
const page = await readFile(new URL('page.html', here), 'utf8');
await writeFile(new URL('../concept-2.html', here), page
  .replace('<html lang="de-CH">', '<!-- Generated from docs/concept-2, do not edit by hand. -->\n<html lang="de-CH">')
  .replace('/*main*/', () => code));
console.log(`concept-2.html: ${Math.round((page.length + code.length) / 1024)} kB`);
