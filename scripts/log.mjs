// Rebuilds the career log in README.md from mwalker.info's own timeline
// (src/data/timeline.ts in mrwalker/mrwalker.github.com), so the profile never drifts from the site.
// Shows every entry from the last year plus the site's pinned highlights, newest first,
// with the same short hashes the site's /log page shows.
import { readFileSync, writeFileSync } from 'node:fs';

const SRC = 'https://raw.githubusercontent.com/mrwalker/mrwalker.github.com/master/src/data/timeline.ts';
const SITE = 'https://mwalker.info';
const MAX = 20;

const ts = await (await fetch(SRC)).text();
const start = ts.indexOf('export const LOG');
const open = ts.indexOf('[', ts.indexOf('=', start));
const close = ts.indexOf('\n];', open);
if (start < 0 || open < 0 || close < 0) throw new Error('LOG array not found in timeline.ts');
// The array is plain object literals of strings and booleans, so it evaluates as JavaScript.
const LOG = new Function(`return ${ts.slice(open, close + 2)}`)();

// Same hash as shortHash() in the site's src/lib/content.ts.
const shortHash = (s) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7);
};

const cutoff = String(new Date().getUTCFullYear() - 1) + new Date().toISOString().slice(4, 7); // YYYY-MM, so month-only dates compare correctly
const entries = LOG.filter((e) => e.pin || e.date >= cutoff).slice(0, MAX);

const lines = entries.map((e, i) => {
  const href = e.href?.startsWith('/') ? SITE + e.href : e.href;
  const msg = href ? `[${e.msg}](${href})` : e.msg;
  const head = i === 0 ? ' `(HEAD -> main)`' : '';
  return `- \`${shortHash(e.date + e.msg)}\` ${e.date}${head} **${e.type}:** ${msg}`;
});

const readme = readFileSync('README.md', 'utf8');
const updated = readme.replace(
  /(<!-- LOG:START -->)[\s\S]*?(<!-- LOG:END -->)/,
  // A function, not a string: messages like "$20M" would otherwise read as $2 back-references.
  (_, open, close) => `${open}\n${lines.join('\n')}\n${close}`,
);
if (updated === readme && !readme.includes('<!-- LOG:START -->')) throw new Error('LOG markers missing from README.md');
writeFileSync('README.md', updated);
console.log(`wrote ${lines.length} log entries`);
