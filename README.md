# CODEX_TACTICAL · RELAY

0.1.0　｜　Codex Tweaks API v3　｜　Windows 桌面优先

RELAY 为 Codex 工作区提供琥珀色双栏外观、顶栏导航和 Windows 默认键位提示。保留客户端的会话、项目、消息、审批和编辑器。独立开发的第三方功能包。

![RELAY 顶栏导航版设计稿，实际效果取决于客户端版本](docs/relay.png)

上图是设计稿。当前阶段为内部试用，尚待真实客户端验收。下载仓库后可直接打开 [RELAY.html](RELAY.html)，无需启动服务。

## 安装与恢复

1. 准备 [Codex Tweaks](https://github.com/codex-tweaks/codex-tweaks) 及其要求的 Node.js 工具链。确认 Tweaks 可以连接到 Codex。
2. 在「功能包」中选择「本地安装」，导入 `ct-relay-0.1.0.zip` 或本目录。检查来源、代码和权限，按提示编译并启用 `ct-relay`。
3. 打开 Codex 工作区中的会话。需要恢复时关闭 `ct-relay`。出现其他主题冲突时可单独启用本包定位原因。

## 使用

- 顶栏映射中英文新建会话、项目、定时任务、插件、站点和命令菜单。项目键定位项目分组。分组已折叠时尝试展开。
- 宿主隐藏侧栏、入口改名或当前模式不提供操作时，相关键会变暗。命令菜单仍可用客户端的默认 Ctrl+K。若原生动作不响应，停用即可恢复。
- 可用宽度小于 790 px、内容高度不足 465 px、主栏过窄或使用系统强制颜色时，隐藏扩展栏并恢复原入口。中等窗口精简标记。
- 底栏是 Windows 默认快捷键速查表。实际快捷键以本机设置为准。本包不改键。
- 没有可识别的消息角色或栏目时保留原生展示。工具执行记录、测试结果、模型与权限都由客户端提供。

## 权限与兼容

仅使用 Renderer。访问当前页面的结构、工作区尺寸、按钮文字和公开的界面属性，临时添加样式、节点和事件监听。无 Node 后端、无持久化、无外部请求、无额外包依赖。没有把会话发送给第三方的代码。

验证范围包括本地 esbuild 编译、模拟工作区交互与浏览器预览。本版尚未在真实 Codex Tweaks 中完成导入验证。宿主更新后，页面标记、按钮响应或布局可能变化。优先检查 `src/adapter.js`。详见 [设计规范](DESIGN.md) 与 [技术说明](TECHNICAL.md)。

## 离线演示

工作区中的 `RELAY.html` 可独立打开。页面中的「停用主题」只影响演示。新建、搜索、切换、置顶和发送采用内存数据，刷新后清除。定时任务、插件、站点、外部应用、权限、模型和终端只展示入口。功能包不包含演示记录。

## 维护

本仓库可独立构建，不需要 Codex Tweaks 主项目的源码。渲染入口在 `src/index.js`，界面映射在 `src/adapter.js`，主题在 `src/theme.css`。开发依赖单独放入 `dev`。

在仓库根目录用 Node.js、pnpm 和 PowerShell 7 执行以下命令。前两行生成演示并运行模拟测试，最后一行生成本地安装包。

```powershell
pnpm --dir dev install --frozen-lockfile --ignore-scripts
pnpm --dir dev test
pwsh -File dev/package.ps1
```

测试生成的 `RELAY.html` 与源码一并提交。安装包位于 `dist`，不含开发工具和本地演示脚本。首次公开前按[实测清单](TECHNICAL.md#实测清单)记录结果。
