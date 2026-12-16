---
description: "AryaCode product layer as a profile bundle: the upstream web surface plus the AryaCode plugin market."
kind: "package-bundle"
---

# `@aryacode/dsh-arya-app`

English | [中文](README.zh.md)

## Summary

The AryaCode product layer, packaged as a profile bundle. It layers over [`web-app`](../web-app/README.md) and adds one row: the plugin market `dshmarket`, the plugin that ships with every AryaCode install. Everything upstream stays byte-identical; [`cordis.patch.yml`](cordis.patch.yml) is the whole of AryaCode's product difference.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Dev Note](#dev-note)

<a id="use-this-package"></a>
## Use this package

The AryaCode desktop application seeds this bundle into a fresh profile as one of the pinned starter plugins. A profile that already carries the bundle manages it like any other installed bundle through `dsh plugin --profile <name>`.

<a id="understand-the-implementation"></a>
## Understand the implementation

The package's substance is `cordis.patch.yml`, declared by the `dsh.bundle.patch` manifest field and resolved by the profile composer through that field. The entry module carries no runtime API, exactly like the upstream `dsh-base` bundle.

| File | Role |
|---|---|
| [`cordis.patch.yml`](cordis.patch.yml) | Product layer: inserts the `dshmarket` plugin row |
| [`package.json`](package.json) | Manifest: name, version, `dsh.bundle.patch`, and the `dshmarket` and `dsh-web-app` dependencies |
| [`src/index.ts`](src/index.ts) | Bundle entry module with no runtime API |

<a id="dev-note"></a>
### Dev Note

None.
