# RELAY 0.1.1 · 发布说明

RELAY 为 Codex 桌面端提供双栏终端工作区。你可以在左边搜索项目、查看待审批会话，在右边继续对话。点击左上方 INTERLINK PROTOCOL 切换语言和布局。

## 体验和安装

- 从源码打开 RELAY.html 可离线体验，示例对话不会发送给模型。
- 实际安装需准备 Windows、Codex 桌面端、Node.js 和支持 API v3 的 [Codex Tweaks](https://github.com/codex-tweaks/codex-tweaks/releases)。在 Tweaks 的「功能包 → 本地安装」选取 ct-relay ZIP，核对来源后编译并启用。
- 要恢复原生界面，在 Tweaks 中关闭 ct-relay。遇到输入或审批异常时请先停用。
- 本次改动见 [更新日志](../CHANGELOG.md)。[使用指南](USAGE.md)提供安装排错和偏好设置说明。

## 测试范围和已知限制

Windows + Edge 离线测试已覆盖亮色、暗色、分栏和模拟弹窗。尚未验证其他系统。宿主更新可能影响布局、快捷键和状态识别。

已验证本机开发同步。通过 Tweaks 全新导入 ZIP 尚未实测。

## 反馈

在仓库 Issues 中提供软件版本、窗口大小、显示缩放及虚构内容的复现步骤。请勿附上原始聊天、账户信息或本机路径。安全问题见 [SECURITY.md](../SECURITY.md)。
