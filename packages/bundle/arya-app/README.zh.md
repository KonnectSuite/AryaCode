---
description: "作为 profile 组合包的 AryaCode 产品层：上游 Web 界面加上 AryaCode 插件市场。"
kind: "package-bundle"
---

# `@aryacode/dsh-arya-app`

[English](README.md) | 中文

## 概述

以 profile 组合包形式提供的 AryaCode 产品层。它叠加在 [`web-app`](../web-app/README.zh.md) 之上，只增加一条配置行：插件市场 `dshmarket`，即每个 AryaCode 安装都自带的插件。上游内容保持逐字节一致；[`cordis.patch.yml`](cordis.patch.yml) 就是 AryaCode 的全部产品差异。

## 目录

- [使用本包](#use-this-package)
- [了解实现](#understand-the-implementation)
- [开发备注](#dev-note)

<a id="use-this-package"></a>
## 使用本包

AryaCode 桌面应用在新建 profile 时把本组合包作为固定起始插件之一写入。已经带有本组合包的 profile 可像任何已安装组合包一样，通过 `dsh plugin --profile <name>` 管理它。

<a id="understand-the-implementation"></a>
## 了解实现

本包的实质是 `cordis.patch.yml`：它由清单字段 `dsh.bundle.patch` 声明，profile 组装器通过该字段解析。入口模块不提供运行时 API，与上游 `dsh-base` 组合包完全相同。

| 文件 | 职责 |
|---|---|
| [`cordis.patch.yml`](cordis.patch.yml) | 产品层：插入 `dshmarket` 插件行 |
| [`package.json`](package.json) | 清单：名称、版本、`dsh.bundle.patch`，以及 `dshmarket` 和 `dsh-web-app` 依赖 |
| [`src/index.ts`](src/index.ts) | 不提供运行时 API 的组合包入口模块 |

<a id="dev-note"></a>
### 开发备注

无。
