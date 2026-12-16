import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ensureReleaseAgePolicy, seedStarterPlugins } from '../src/seed-starter-plugins.ts'
import { STARTER_PLUGINS, type StarterPlugin } from '../src/starter-plugins.ts'

/** Directory holding the shipped seed tarballs. */
const SEED_DIR = join(import.meta.dirname, '..', 'seed')

/** The market's package name: the entry an installer must carry forward. */
const MARKET_NAME = 'dshmarket'

/** The market entry itself, resolved once so a missing entry fails loudly. */
function marketEntry(): StarterPlugin {
  const entry = STARTER_PLUGINS.find(plugin => plugin.name === MARKET_NAME)
  if (entry === undefined) throw new Error(`the starter list does not carry ${MARKET_NAME}`)
  return entry
}

const MARKET = marketEntry()

/** A version older than anything published, so it always loses the comparison. */
const OLD = '0.0.1'

type Versions = Readonly<Record<string, string>>

/** Write the pnpm stand-in: record the arguments, change nothing, succeed. */
function fakePnpm(dir: string): string {
  const path = join(dir, 'fake-pnpm.cjs')
  writeFileSync(path, 'require("node:fs").appendFileSync("calls.log", process.argv.slice(2).join(" ") + "\\n")\n')
  return path
}

/** A profile that already has every starter plugin at the given versions. */
function profileWith(versions: Versions): string {
  const dir = mkdtempSync(join(tmpdir(), 'seed-upgrade-'))
  const dependencies: Record<string, string> = {}
  for (const plugin of STARTER_PLUGINS) {
    const version = versions[plugin.name] ?? plugin.version
    const installed = join(dir, 'node_modules', plugin.name)
    mkdirSync(installed, { recursive: true })
    writeFileSync(join(installed, 'package.json'), JSON.stringify({ name: plugin.name, version }))
    dependencies[plugin.name] = version
  }
  writeFileSync(join(dir, 'package.json'), JSON.stringify({
    name: 'seed-upgrade-profile',
    private: true,
    dependencies,
  }))
  return dir
}

/**
 * Seed one profile.
 * @param dir - profile directory.
 * @returns the report.
 */
async function seed(dir: string) {
  return await seedStarterPlugins({
    profile: 'dsh',
    dir,
    seedDir: SEED_DIR,
    node: process.execPath,
    pnpm: fakePnpm(dir),
  })
}

describe('seeding an existing profile', () => {
  it('replaces a plugin this build ships newer, so the market can carry forward', async () => {
    const dir = profileWith({ [MARKET.name]: OLD })
    const report = await seed(dir)
    // The market is part of the app; leaving an old one in place is what let an
    // installer update keep the in-use plugin update bug alive.
    expect(report.upgraded).toContain(`${MARKET.name}@${OLD}`)
    expect(report.installed).not.toContain(MARKET.name)
    expect(readFileSync(join(dir, 'calls.log'), 'utf8')).toContain(`add file:${join(SEED_DIR, MARKET.tarball)}`)
    const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>
      dsh: { profile: { bundles: string[] } }
    }
    // The range is recorded, never the file: spec, or the market could not update it again.
    expect(manifest.dependencies[MARKET.name]).toBe(MARKET.range)
    expect(manifest.dsh.profile.bundles).toContain(MARKET.name)
  })

  it('leaves a plugin alone when the profile already has this build or newer', async () => {
    const dir = profileWith({})
    const report = await seed(dir)
    for (const plugin of STARTER_PLUGINS) {
      expect(report.present).toContain(`${plugin.name}@${plugin.version}`)
    }
    expect(report.upgraded).toEqual([])
    expect(existsSync(join(dir, 'calls.log'))).toBe(false)
  })

  it('never asks pnpm to install an unverified tarball', async () => {
    const dir = profileWith({ [MARKET.name]: OLD })
    // A corrupted seed file must stop the run before pnpm is asked to install it.
    const broken = join(dir, 'seed')
    mkdirSync(broken, { recursive: true })
    writeFileSync(join(broken, MARKET.tarball), 'not the shipped bytes')
    const report = await seedStarterPlugins({
      profile: 'dsh',
      dir,
      seedDir: broken,
      node: process.execPath,
      pnpm: fakePnpm(dir),
    })
    expect(report.failed.map(entry => entry.name)).toContain(MARKET.name)
    expect(report.failed.find(entry => entry.name === MARKET.name)?.reason).toContain('does not match its recorded integrity')
  })
})

describe('the profile release-age policy', () => {
  it('turns off the hold a profile has never stated', () => {
    const dir = mkdtempSync(join(tmpdir(), 'seed-policy-'))
    try {
      writeFileSync(join(dir, 'pnpm-workspace.yaml'), 'packages:\n  - .\n\nnodeLinker: hoisted\n')
      expect(ensureReleaseAgePolicy(dir)).toBe('set')
      const yaml = readFileSync(join(dir, 'pnpm-workspace.yaml'), 'utf8')
      expect(yaml).toContain('minimumReleaseAge: 0')
      // Stated once, the policy must not accumulate copies on later runs.
      expect(ensureReleaseAgePolicy(dir)).toBe('present')
      expect(yaml.match(/minimumReleaseAge:/gu)).toHaveLength(1)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('keeps a window a person chose', () => {
    const dir = mkdtempSync(join(tmpdir(), 'seed-policy-keep-'))
    try {
      writeFileSync(join(dir, 'pnpm-workspace.yaml'), 'packages:\n  - .\n\nminimumReleaseAge: 2880\n')
      expect(ensureReleaseAgePolicy(dir)).toBe('present')
      expect(readFileSync(join(dir, 'pnpm-workspace.yaml'), 'utf8')).toContain('minimumReleaseAge: 2880')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

/**
 * A pnpm stand-in that behaves like the real one where the seed once broke:
 * on every `add` it re-resolves the whole profile manifest against npm, where
 * the newest @aryacode/dsh-engineering is 0.109.0 — so a manifest already
 * carrying `>=0.113.0 <1.0.0` fails the next add with ERR_PNPM_NO_MATCHING_VERSION.
 * It records every call and installs the tarball it is handed.
 */
function registryPnpm(dir: string): string {
  const path = join(dir, 'fake-registry-pnpm.cjs')
  const shipped: Record<string, readonly [string, string]> = {}
  for (const plugin of STARTER_PLUGINS) shipped[plugin.tarball] = [plugin.name, plugin.version]
  const script = String.raw`const fs = require('node:fs')
const path = require('node:path')
const args = process.argv.slice(2)
const dir = process.cwd()
fs.appendFileSync(path.join(dir, 'calls.log'), args.join(' ') + '\n')
const pkgPath = path.join(dir, 'package.json')
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
const SHIPPED = ` + JSON.stringify(shipped) + String.raw`
const NPM_LATEST = { 'dshmarket': '1.88.3', 'dsh-better-sidebar': '0.35.1', '@aryacode/dsh-engineering': '0.109.0' }
function parts(v) { return v.split('.').map(Number) }
function cmp(a, b) { for (let i = 0; i < 3; i++) { if (a[i] !== b[i]) return a[i] - b[i] } return 0 }
function admits(range, version) {
  const v = parts(version)
  let m = /^\^(\d+\.\d+\.\d+)$/.exec(range)
  if (m) { const base = parts(m[1]); if (base[0] !== 0) return v[0] === base[0] && cmp(v, base) >= 0; if (base[1] !== 0) return v[0] === 0 && v[1] === base[1] && cmp(v, base) >= 0; return v[0] === 0 && v[1] === 0 && v[2] === base[2] }
  m = /^>=(\d+\.\d+\.\d+) <(\d+\.\d+\.\d+)$/.exec(range)
  if (m) return cmp(v, parts(m[1])) >= 0 && cmp(v, parts(m[2])) < 0
  return range === version
}
for (const [name, spec] of Object.entries(pkg.dependencies || {})) {
  if (spec.startsWith('file:') || spec.startsWith('link:') || spec.startsWith('workspace:')) continue
  const latest = NPM_LATEST[name]
  if (latest !== undefined && !admits(spec, latest)) {
    process.stderr.write('[ERR_PNPM_NO_MATCHING_VERSION] No matching version found for ' + name + '@' + spec + ' while fetching it from https://registry.npmjs.org/\nThe latest release of ' + name + ' is "' + latest + '".\n')
    process.exit(1)
  }
}
const spec = args[1]
let entry = null
if (spec !== undefined && spec.startsWith('file:')) {
  entry = SHIPPED[path.basename(spec)] || null
} else if (spec !== undefined) {
  const at = spec.lastIndexOf('@')
  if (at > 0) entry = [spec.slice(0, at), spec.slice(at + 1)]
}
if (entry === null) { process.stderr.write('unexpected add spec ' + spec + '\n'); process.exit(1) }
const name = entry[0]
const version = entry[1]
const nm = path.join(dir, 'node_modules', name)
fs.mkdirSync(nm, { recursive: true })
fs.writeFileSync(path.join(nm, 'package.json'), JSON.stringify({ name: name, version: version }))
pkg.dependencies = pkg.dependencies || {}
pkg.dependencies[name] = spec.startsWith('file:') ? 'file:' + path.relative(dir, spec.slice(5)) : spec
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
`
  writeFileSync(path, script)
  return path
}

describe('seeding a fresh profile', () => {
  it('installs every starter plugin from its tarball before recording any range', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'seed-order-'))
    try {
      writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'seed-order-profile', private: true, dependencies: {} }))
      const report = await seedStarterPlugins({
        profile: 'dsh',
        dir,
        seedDir: SEED_DIR,
        node: process.execPath,
        pnpm: registryPnpm(dir),
      })
      // With a range recorded after each install, the third add re-resolved
      // @aryacode/dsh-engineering against npm (newest 0.109.0) and exited 1,
      // so dsh-better-sidebar never installed. All three must land.
      expect(report.failed).toEqual([])
      expect(report.installed).toEqual(STARTER_PLUGINS.map(plugin => plugin.name))
      expect(report.present).toEqual([])
      const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
        dependencies: Record<string, string>
        dsh: { profile: { bundles: string[] } }
      }
      for (const plugin of STARTER_PLUGINS) {
        // Installed from the shipped bytes, then recorded as the updatable range.
        expect(manifest.dependencies[plugin.name]).toBe(plugin.range)
        expect(manifest.dsh.profile.bundles).toContain(plugin.name)
        const installed = JSON.parse(readFileSync(join(dir, 'node_modules', plugin.name, 'package.json'), 'utf8')) as { version: string }
        expect(installed.version).toBe(plugin.version)
      }
      const calls = readFileSync(join(dir, 'calls.log'), 'utf8').trim().split('\n')
      expect(calls).toHaveLength(STARTER_PLUGINS.length)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
