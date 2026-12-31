# INTERLINK PROTOCOL · RELAY

[English](README.en.md) · [更新日志](CHANGELOG.md) · [参与开发](CONTRIBUTING.md) · [安全反馈](SECURITY.md)

**一个为 Codex 桌面端设计的终端风格工作区。** 在左侧筛选项目、查看哪些会话在等待确认，在右侧继续对话、审查变更或处理审批。通过 [Codex Tweaks](https://github.com/codex-tweaks/codex-tweaks) 安装，可随时停用。

`ct-relay` · 0.1.1 · Tweaks API v3 · Windows 优先 · 中文 / English

[使用指南](docs/USAGE.md) · [常见问题](docs/USAGE.md#常见问题) · [设计规范](DESIGN.md) · [技术说明](TECHNICAL.md)

![RELAY 琥珀色工作区，左侧为导航和项目树，右侧为会话与输入框，底部为快捷键和主题开关](docs/relay-workspace.png)

*离线演示，项目、会话和模型名称均为示例。实际可用功能以你的 Codex 客户端为准。*

**[下载 Tweaks 安装包 ct-relay-0.1.1.zip](https://github.com/771217832/codex-tweaks-relay/releases/download/v0.1.1/ct-relay-0.1.1.zip)** · 在 Tweaks 的「功能包 → 本地安装」直接选择该 ZIP，无需解压。GitHub 自动生成的 Source code 用于开发。

## 先试用

下载并解压仓库源码，在浏览器中打开根目录的 `RELAY.html`，无需安装依赖或启动服务。可以试试在左侧输入 `Chart`，按 **Enter** 打开示例会话，再点底栏的 **[磷光绿]** 切换配色。

演示中的发送操作只更新当前页面，刷新后清除模拟会话的改动。右上角的「停用主题」只影响演示。功能包 ZIP 不含演示页。

## 安装到 Codex

1. 准备 Codex 桌面客户端、[Node.js](https://nodejs.org/) 和 [Codex Tweaks](https://github.com/codex-tweaks/codex-tweaks/releases)。打开 Tweaks，确认概览页显示「已连接 Codex」。首次连接遇到问题可参照 [Tweaks 安装说明](https://github.com/codex-tweaks/codex-tweaks#开始使用)。
2. 在 Tweaks 打开 **功能包 → 本地安装**。已有 RELAY 功能包时选 `ct-relay-*.zip`。如果下载的是仓库源码，先解压，再选同时包含 `package.json` 和 `src/` 的项目根目录。
3. 核对来源和包名 **ct-relay**，按提示完成编译，打开功能包开关。普通安装无需启用开发者模式。
4. 回到 Codex，打开一个会话并拉宽窗口。看到左上角 **INTERLINK PROTOCOL** 铭牌后，点击它即可调整布局和语言。

**恢复原界面**　打开 Tweaks 的「功能包」，关闭 `ct-relay`。只想恢复原生菜单或项目列表时，见[局部恢复方法](docs/USAGE.md#恢复原生界面)。

## 第一次使用

| 想做什么 | 在哪里操作 |
| --- | --- |
| 找到正在处理的会话 | 点左栏「项目」，输入项目名或会话标题。按 Enter 打开首个匹配会话，按 Esc 清空筛选 |
| 查看任务进度 | 把鼠标移到会话右侧的状态标识，或用 Tab 聚焦会话。看到「待确认」时，打开会话处理请求 |
| 更换配色 | 从底栏选择琥珀、磷光绿、钴蓝或银白。当前选择以亮色显示 |
| 给对话留出更多空间 | 点击左上角铭牌，开启「紧凑布局」或关闭「底部快捷键」 |

更多操作见[使用指南](docs/USAGE.md)，包括进度标记、快捷键、偏好保存范围和故障排查。

## 兼容性与隐私

RELAY 是第三方功能包，主要在 Windows 桌面端验证。它依赖客户端当前渲染的界面结构，客户端升级后部分入口或排版可能需要适配。其他平台尚未验证。

功能包仅声明渲染进程入口，无 Node 后端，不主动发起网络请求。它在当前页面读取项目名、会话标题和可见任务状态等信息，使用本机存储保存界面偏好。「编辑 → 粘贴」会在你选择该操作时尝试读取剪贴板文本。会话发送和权限审批由 Codex 处理。详见[数据使用说明](docs/USAGE.md#数据与权限)。

## 从源码构建

开发和测试需要 Node.js、pnpm、PowerShell 7 和 Microsoft Edge。以下命令在仓库根目录运行。

```powershell
pnpm --dir dev install --frozen-lockfile --ignore-scripts
pnpm --dir dev test
pwsh -File dev/package.ps1 -Development
```

测试会重新生成 `RELAY.html`，离线视觉报告位于 `output/visual/index.html`。打包脚本将生成 `dist/ct-relay-0.1.1-dev.zip`。修改主题可从 [theme.css](src/theme.css) 开始，界面识别和交互分别见 [adapter.js](src/adapter.js) 与 [index.js](src/index.js)。

## 反馈与许可

反馈时请附 Codex、Tweaks、RELAY 版本，窗口大小、显示缩放和复现步骤。请用虚构内容复现，避免公开会话原文、项目路径、账号信息或令牌。

RELAY 是独立的第三方功能包。原创代码和配套文档采用 [MIT 许可证](LICENSE)。[第三方素材声明](THIRD_PARTY_NOTICES.md)列出了字体来源与许可。

维护者可在源码仓库的 `docs/RELEASE-CHECKLIST.md` 查看公开前检查清单。运行 `node dev/prepare-demo.cjs` 可在本机生成静态演示 `output/pages/index.html`，不会上传文件。
