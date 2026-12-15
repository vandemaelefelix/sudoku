import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

// A rule whose regex matches no module checks nothing, and the cruiser still passes.
export function unmatchedPatterns(rules, sources) {
  const missing = []
  for (const rule of rules) {
    for (const side of ['from', 'to']) {
      const raw = rule[side]?.path
      if (raw === undefined) continue
      for (const pattern of Array.isArray(raw) ? raw : [raw]) {
        const regex = new RegExp(pattern.replace(/\$\d/g, '[^/]+'))
        if (!sources.some((source) => regex.test(source))) missing.push(`${rule.name} ${side}.path ${pattern}`)
      }
    }
  }
  return missing
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const config = createRequire(import.meta.url)('../../.dependency-cruiser.cjs')
  // The targets come from the boundaries script, so the guard cruises the same modules.
  const script = JSON.parse(readFileSync('package.json', 'utf8')).scripts.boundaries
  const args = script
    .replace(/^depcruise /, '')
    .replace(/ --config .*$/, '')
    .split(' ')
  let json
  try {
    json = execFileSync(
      process.execPath,
      [
        'node_modules/dependency-cruiser/bin/dependency-cruiser.mjs',
        ...args,
        '--config',
        '.dependency-cruiser.cjs',
        '--output-type',
        'json',
      ],
      {
        encoding: 'utf8',
        maxBuffer: 1 << 28,
      },
    )
  } catch (error) {
    json = error.stdout
  }
  const sources = JSON.parse(json).modules.flatMap((module) => [
    module.source,
    ...module.dependencies.map((d) => d.resolved),
  ])
  const missing = unmatchedPatterns(config.forbidden, sources)
  if (missing.length > 0) {
    console.error(`These rule patterns match no module:\n${missing.join('\n')}`)
    process.exit(1)
  }
  console.log(`All patterns of ${config.forbidden.length} rules match a module.`)
}
