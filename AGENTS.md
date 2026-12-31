# RELAY 项目约定

先读 DESIGN.md 和 TECHNICAL.md。docs/relay.png 是 1920 × 1080 的设计基准。延续琥珀色终端的亮度分级、粗框、紧凑排版和等宽标签。真实会话节点与演示节点共用样式。调整时优先修改 src/theme.css，结构识别在 src/adapter.js，挂载和清理在 src/index.js。不要用隐藏功能、放宽验收值或只改演示掩盖问题。

## 检查

- 依赖仅在 dev 目录。首次运行 pnpm --dir dev install --frozen-lockfile --ignore-scripts。需要 Windows、Node 和 Edge。
- 在仓库根目录运行 node dev/maintain.cjs。未变化且上次通过则跳过。首次运行读取本机 webview.asar 中的公开标记字符串。找不到安装位置时可设置 RELAY_WEBVIEW 指向该文件。标记存在不等同于已在会话中挂载。
- pnpm --dir dev test 可单独跑离线检查。查看 output/visual/index.html 与 metrics.json。旧版离线演示存放在本机 output/before/RELAY.html，只使用可信的本项目版本。缺少它会省略前后差异，禁止自动更新设计基准。没有真实截图证据时明确标记为离线模拟。
- 仅经授权运行 node dev/maintain.cjs --repair。只在新的视觉失败时调用本机登录的 codex.exe，输入为设计图、虚构会话截图、CSS 和测量值，可能产生模型用量。只读模型提出替换建议，脚本仅替换本地 CSS 并重测，最多两轮，未通过恢复原 CSS。缺少主机标记时交由 Agent 对照当前结构修复，禁止猜测按钮。不要在监听同步时运行修复。禁止循环触发新的 Agent。
- 维护脚本与测试目录不进入发布包。不得保存或发送真实对话、完整 DOM、访问令牌或私人桌面截图。

## 本地同步

- 仅开发机使用。Tweaks 功能包页启用 RELAY 和开发者模式，关闭未知 Node 自动授权。开发者模式也会检查其他已启用包。开发迭代期间固定版本和依赖。不要修改宿主配置、缓存、安装包或私有模块。
- node dev/sync.cjs status 检查安装状态。用户要求应用时运行 node dev/sync.cjs apply。先跑测试，再备份并只同步三个运行时文件。校验 Tweaks 编译指纹、加载日志和实际生成的 CSS。同步失败自动恢复。发生未知变更立即停下，保留已有修改。
- node dev/sync.cjs watch 在前台监听源码变化，Ctrl+C 结束。仅在需要连续开发时开启。无需常驻或开机自启。监听时不要并行运行维护任务。使用独立终端时优先指定 RELAY_WEBVIEW。客户端升级后重新启动监听，以便选取新版资源。
- node dev/sync.cjs rollback 恢复上一份已同步的安装副本，保留工作区修改。先停监听，否则重新启动会再次同步工作区版本。备份和上次指纹在 output/sync 内，勿删除。
- 在真实客户端检查宽屏及分屏、侧栏、中文输入、停止与审批、草稿、停用恢复。底栏左下角 RELAY 的悬停提示用于本地诊断。不能把编译成功或离线结果报告成真实渲染验收。
- 使用 pwsh -File dev/package.ps1 -Development 生成内部包。未经维护者确认不得发布新版本。

## 实机截图

- 仅 Windows 开发机使用。同步、监听和回退成功后自动拍摄一次。显式状态查询、日常浏览和纯离线测试不会拍摄。设置 RELAY_CAPTURE=0 可关闭同步后的截图。
- 单独采集运行 node dev/capture.cjs。只捕获已验证的 Codex 应用窗口，保留主题顶栏、键位条和边框，其余区域按亮度分块。结果在 output/client/index.html，最多保留两张脱敏图，核对时间戳再下结论。当前实现只识别 RELAY 琥珀色横条和边框。
- 原图仅限用户本地预览。不得将日常会话原图写入文件或传给模型。仅在明确使用全虚构测试窗口时才可使用完整截图选项。详见 TECHNICAL.md。
