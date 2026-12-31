// Builds the README settings tables from the TSDoc in src/config/GlobeConfig.ts
// and writes them between <!-- settings:start --> and <!-- settings:end --> in README.md.
// Usage: npm run docs
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const source = readFileSync(join(root, 'src/config/GlobeConfig.ts'), 'utf8')
const body = source.slice(source.indexOf('export interface GlobeConfig {'), source.indexOf('\n}\n', source.indexOf('export interface GlobeConfig {')))

const sections = []
const pattern = /^\s*\/\/\s*(?:-+\s*)?([a-z][a-z ]*?)\s*-*\s*$|\/\*\*([\s\S]*?)\*\/\s*(\w+)\??:/gm
for (const match of body.matchAll(pattern)) {
  if (match[1]) {
    sections.push({ title: match[1][0].toUpperCase() + match[1].slice(1), rows: [] })
    continue
  }
  const lines = match[2].split('\n').map((l) => l.replace(/^\s*\*\s?/, '').trim()).filter(Boolean)
  const def = lines.find((l) => l.startsWith('@default'))?.replace('@default', '').trim() ?? ''
  const text = lines.filter((l) => !l.startsWith('@')).join(' ').replace(/\|/g, '\\|')
  sections.at(-1).rows.push(`| \`${match[3]}\` | ${def ? `\`${def}\`` : ''} | ${text} |`)
}

const table = sections
  .map((s) => [`### ${s.title}`, '', '| Setting | Default | What it does |', '| --- | --- | --- |', ...s.rows].join('\n'))
  .join('\n\n')

const readmePath = join(root, 'README.md')
const readme = readFileSync(readmePath, 'utf8')
const start = '<!-- settings:start -->'
const end = '<!-- settings:end -->'
const next = readme.replace(new RegExp(`${start}[\\s\\S]*?${end}`), `${start}\n\n${table}\n\n${end}`)
writeFileSync(readmePath, next)
console.log(`${sections.reduce((n, s) => n + s.rows.length, 0)} settings in ${sections.length} groups`)
