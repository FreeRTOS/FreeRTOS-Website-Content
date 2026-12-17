// Compiles every Markdown file under a directory the way the website build
// does, so syntax errors fail a pull request instead of the site build.
//
// The site compiles .md files as MDX (gatsby-plugin-mdx with remark-gfm).
// MDX has no indented code blocks, and treats { } and < > in text as
// JavaScript and JSX. This script reports the file, line and column of the
// first error in each file.
//
// Usage: node check-mdx.mjs <content-directory>

import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { compile } from '@mdx-js/mdx';
import remarkGfm from 'remark-gfm';

const root = process.argv[2];
if (!root || !fs.existsSync(root)) {
  console.error('Usage: node check-mdx.mjs <content-directory>');
  process.exit(2);
}

// Workflow commands need %, CR and LF escaped in the message.
const escapeData = (text) =>
  text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const escapeProperty = (text) =>
  escapeData(text).replace(/:/g, '%3A').replace(/,/g, '%2C');

const files = fs
  .readdirSync(root, { recursive: true })
  .map((entry) => path.join(root, entry))
  .filter((file) => /\.(md|mdx)$/i.test(file) && fs.statSync(file).isFile())
  .sort();

let failures = 0;

const report = (file, line, column, message, source) => {
  failures += 1;
  const location = line ? `:${line}${column ? `:${column}` : ''}` : '';
  console.log(`${file}${location}\n  ${message}`);
  if (source !== undefined) {
    console.log(`  > ${source.slice(0, 120)}`);
  }
  const properties = [
    `file=${escapeProperty(file)}`,
    line ? `line=${line}` : '',
    column ? `col=${column}` : '',
    'title=MDX compile error',
  ].filter(Boolean);
  console.log(`::error ${properties.join(',')}::${escapeData(message)}`);
};

for (const file of files) {
  const raw = fs.readFileSync(file, 'utf8');

  let parsed;
  try {
    parsed = matter(raw);
  } catch (error) {
    const reason = error.message.split('\n')[0].replace(/:$/, '');
    report(file, 1, 1, `Invalid front matter: ${reason}`);
    continue;
  }

  // The site strips the front matter before compiling. Replace it with blank
  // lines so reported line numbers match the file.
  const frontMatter = raw.slice(0, raw.length - parsed.content.length);
  const body = frontMatter.replace(/[^\n]/g, '') + parsed.content;

  try {
    await compile(body, { remarkPlugins: [remarkGfm], format: 'mdx' });
  } catch (error) {
    const message = String(error.reason ?? error.message).split('\n')[0];
    let line = error.line ?? error.position?.start?.line;
    let column = error.column ?? error.position?.start?.column;
    if (!line) {
      // Some errors, such as an unclosed tag, give the position only in the
      // message, as "(line:column-line:column)".
      const match = message.match(/\((\d+):(\d+)(?:-\d+:\d+)?\)/);
      if (match) {
        [, line, column] = match.map(Number);
      }
    }
    report(file, line, column, message, line ? raw.split('\n')[line - 1] : undefined);
  }
}

console.log(`\nChecked ${files.length} files, ${failures} with errors.`);
process.exit(failures ? 1 : 0);
