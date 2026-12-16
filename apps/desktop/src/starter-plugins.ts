/**
 * Plugins every AryaCode profile receives when it is created.
 *
 * This list is product data, not configuration: it is the answer to "what does
 * a fresh AryaCode install already have?", and it is the only place that
 * question is answered. Adding a plugin to the shipped set is a one-line change
 * here.
 *
 * Every entry is an UPSTREAM package. AryaCode ships no fork of any of them: the
 * market is `dshmarket`, the sidebar is `dsh-better-sidebar`, and the engineering
 * bundle is `@aryacode/dsh-engineering`, which is this product's own plugin rather
 * than a fork of an upstream one. Rebranding the harness does not mean rebranding
 * the plugin ecosystem, and a fork of a plugin would have to be maintained,
 * reviewed and re-published by us forever.
 *
 * Each entry names an exact, validated build and the tarball that carries it.
 * Shipping the tarball is deliberate: a third-party publisher could delete the
 * repository or unpublish the version at any time. With the bytes in our own
 * artifact the install no longer depends on that promise holding, and updates
 * keep working afterwards while the registry is alive. The tarball's own
 * dependencies are ordinary registry dependencies, so a first run still
 * resolves them from the pnpm store or, when one is missing there, the network;
 * only the plugin itself is guaranteed to be present.
 * `integrity` is verified before install so a substituted or corrupted tarball
 * is refused rather than executed.
 *
 * Two rules make the seeded plugin indistinguishable from one installed through
 * the market, and both are enforced by tests:
 *
 * 1. `range` is a semver range, never a `file:` or `workspace:` spec. The seed
 *    installs from the tarball, then records the range, so the market can still
 *    update the plugin afterwards. Recording the file spec would pin the
 *    profile to the installer's bytes forever - the rebuild-the-installer
 *    treadmill this project exists to escape.
 * 2. Entries are npm package names, not paths, for the same reason.
 *
 * The recorded ranges are deliberately wider than the caret a normal dependency
 * would use. `^0.85.3` on a `0.x` package admits only `0.85.x`, so an installer
 * that shipped `0.85.3` could never accept `0.113.0` even though the updater
 * offered it: upstream's registry updater honours the recorded range, and a
 * `0.x` caret is a minor-version prison. `>=<seeded> <1.0.0` admits every later
 * release of the same major while still refusing an unreviewed `1.0` breaking
 * jump. For the market, which publishes `1.x`, the ordinary caret is enough.
 *
 * @module starter-plugins
 */

/** One plugin that a fresh AryaCode profile starts with. */
export interface StarterPlugin {
  /** npm package name, exactly as the market would install it. */
  readonly name: string
  /** Semver range recorded in the profile, so updates stay possible. */
  readonly range: string
  /** Exact version the shipped tarball contains. */
  readonly version: string
  /** Tarball file name under the seed directory. */
  readonly tarball: string
  /** Subresource-integrity string of that tarball, verified before install. */
  readonly integrity: string
}

/** Plugins shipped pre-installed in every AryaCode profile. */
export const STARTER_PLUGINS: readonly StarterPlugin[] = [
  {
    // Upstream plugin market: github.com/dsh-market/dshmarket, MIT.
    name: 'dshmarket',
    range: '^1.88.3',
    version: '1.88.3',
    tarball: 'dshmarket-1.88.3.tgz',
    integrity: 'sha512-hxlQz7RtcK3WkN5P+HNBCbsjdQxmYI6+jBQi+PXlADPaU3mzWHHZqPlcCcE0Q/A8Eu8HYiTAbD1Idne/epc7og==',
  },
  {
    // This product's own engineering plugin: github.com/KonnectSuite/dsh-engineering.
    // Published from the GitHub release, not npm, whose latest is older than the tag.
    name: '@aryacode/dsh-engineering',
    range: '>=0.113.0 <1.0.0',
    version: '0.113.0',
    tarball: 'aryacode-dsh-engineering-0.113.0.tgz',
    integrity: 'sha512-84RKbCYMQ03oKVBCngEfyV8PBz0Kcn/0SNMy07/06KAb/iHjiDOpue/UuUEaxn88Mg9A8W2LSrufqDgTzn4J+A==',
  },
  {
    // Upstream sidebar: github.com/omdsh-dev/DSH-better-sidebar, npm `dsh-better-sidebar`.
    name: 'dsh-better-sidebar',
    range: '>=0.35.1 <1.0.0',
    version: '0.35.1',
    tarball: 'dsh-better-sidebar-0.35.1.tgz',
    integrity: 'sha512-rpAIr0m0sAMsH4ZnxDM8qoHbOmzc4DbpjGxr6kk497eyZsVmhH8hsn4kSUT8L96fTJ45aeHHZ8peWeTDFSJPXw==',
  },
]
