# INTERLINK PROTOCOL · RELAY

[简体中文](README.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md)

An independent terminal-style workspace for the Codex desktop app. Filter projects on the left, check which sessions need approval, and continue a conversation or review changes on the right.

**ct-relay 0.1.1 · Windows · Codex Tweaks API v3**

![Amber workspace with project search, session log and keyboard shortcuts](docs/relay-workspace.png)

The screenshot uses fictional data. Available actions depend on your version of Codex.

**[Download ct-relay-0.1.1.zip](https://github.com/771217832/codex-tweaks-relay/releases/download/v0.1.1/ct-relay-0.1.1.zip)** and select the ZIP directly in Tweaks under Packages → Local install. Keep it zipped.

## Try it offline

Open RELAY.html from the source archive in a browser. Search for **Chart**, press Enter and switch palettes in the footer. The demo uses sample messages and resets on reload. It is separate from the installation ZIP.

## Install and restore

1. Install Codex desktop, [Node.js](https://nodejs.org/) and [Codex Tweaks](https://github.com/codex-tweaks/codex-tweaks/releases). Confirm that Tweaks is connected to Codex.
2. In Tweaks, open the packages page and choose local installation. Select the ct-relay ZIP or the extracted project directory containing package.json and src.
3. Verify the source and package ID, compile and enable **ct-relay**. Developer mode is optional.
4. Open a conversation in a wide window. Click **INTERLINK PROTOCOL** for language and compact layout. Use the footer to switch colors.

Clear the filter and click **+ Show more** below a project to reveal older chats. **− Show less** collapses the list when Codex offers that action. Counts and title searches cover loaded chats only. Use **Native ↗** if the control is missing.

To restore the native UI, disable ct-relay in Tweaks. If an action stops working after a client update, disable RELAY and retry in Codex. Other platforms are unverified.

## Privacy and feedback

The renderer reads visible project names, conversation titles and task states. Preferences are stored locally. The Paste action can read the clipboard when invoked. RELAY has no Node backend and initiates no network requests. Codex handles messages and approvals.

Report bugs with Windows, Codex, Tweaks and RELAY versions, window dimensions, display scale and synthetic steps. Follow the [security policy](SECURITY.md) for sensitive issues.

## Development

Use Windows with Node.js, pnpm, PowerShell 7 and Microsoft Edge. Run from the source root.

```powershell
pnpm --dir dev install --frozen-lockfile --ignore-scripts
pnpm --dir dev test
pwsh -File dev/package.ps1 -Development
```

Tests rebuild RELAY.html and write a report to output/visual/index.html. The development ZIP is generated in dist. See [contribution guidelines](CONTRIBUTING.md).

## License

[MIT](LICENSE) covers original code and documentation. [Font notices](THIRD_PARTY_NOTICES.md) apply separately.
