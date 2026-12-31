# 参与开发 / Contributing

先读 [设计规范](DESIGN.md) 和 [技术说明](TECHNICAL.md)。请用虚构会话复现问题。涉及安全或隐私时遵循 [安全反馈](SECURITY.md)。

1. Create a topic branch. Keep UI detection in src/adapter.js, behavior in src/index.js and styling in src/theme.css.
2. Add a regression case in dev/check.cjs or dev/visual.cjs. Use synthetic fixtures only. Keep existing visual thresholds.
3. Follow the [Windows build steps](README.en.md#development). Commit regenerated RELAY.html with any source changes that affect it.
4. Describe the symptom, fix, versions and tests in the pull request. Distinguish offline checks from a live Codex session. Include a synthetic screenshot for visible changes.

请勿提交 output、dist、node_modules、真实截图或个人路径。不要修改宿主配置。日常开发无需运行本机同步、抓图或自动修复脚本。提交前检查 Git 作者邮箱是否适合公开。

Only submit material you have the right to contribute. Original code and documentation are contributed under [MIT](LICENSE). For external assets include source, author, license, modifications and redistribution terms. See [asset notices](THIRD_PARTY_NOTICES.md).
