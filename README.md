# @deepseek-ai/dsh-client-ui-aqua

English | [中文](README.zh.md)

Aqua is a highly customizable glassmorphism theme for the DeepSeek Harness web UI. The header, sidebar, composer, stats line, and trajectory view all become panes of frosted glass. you can put video for wallpaper and Switch it off and the stock UI comes back exactly, with no source changes to DSH itself.

> **About this repository (maintained successor)**
>
> This repository (previously `Jihao2048/DSH-Transparent-UI-Plugin`) is the **maintained successor** to [WYH66666666/DSH-Transparent-UI-Plugin](https://github.com/WYH66666666/DSH-Transparent-UI-Plugin), and continues its development.
>
> The original project was written against an older DeepSeek Harness API. Once Harness moved to `0.2.2`, the `@deepseek-ai/dsh-client-runtime` package it imported no longer existed and several icons had been renamed, so the plugin **failed to load entirely** (the web boot aborted with `import failed`). Its layout rewrite also collided with the new window-chrome and sidebar geometry: even with loading fixed, the collapse toggle and the chat column landed in the wrong place.
>
> This repository therefore does not patch the old code — the theme and style layers are **rewritten against the current API**, and development continues from here. See the v1.4.0 entry in [CHANGELOG](CHANGELOG.md) for the details.
>
> Future Harness compatibility work, bug fixes and features happen in this repository.

![](assets/1.png)

![](assets/2.png)

## Features

- **Two modes**: **Mica** restyles the layout into floating glass cards (blur and frost adjustable), while **Compatibility Mode** keeps the stock layout byte-for-byte and only swaps the material to generic glass — other plugins' UI gets the same treatment automatically
- **Free backdrop**: a living fluid board (hue adjustable) or your own wallpaper (fills the page, aspect preserved, with its own blur and frost); light wallpapers look best in light mode, dark wallpapers in dark mode
- **Background brightness**: follows the resolved scheme — dark mode darkens (0–50), light mode brightens (50–100), 50 is unchanged
- **Particle whale**: the deepseek.com/harness centerpiece fish (a 2D port of the site's particle engine), centered in the chat area right of the sidebar — white particles on dark, gray on light, toggleable in settings
- **Glossy "Harness" badge**: in dark mode the sidebar wordmark wears the official nameplate pill (135° gradient ring + soft glow); light mode keeps the stock plate
- **Edge fades**: 5px gradient blur bands pinned to the top and bottom of the page, above the chat content — scrolling content melts into the edges; faint white veil on light, faint black on dark
- One switch: off restores the stock UI exactly, and every effect is removed with the plugin

## Installation

### Option 1: npm one-liner (recommended)

```sh
dsh plugin --profile web add dsh-client-ui-aqua
```

Installs the latest version from npm and registers it as a profile plugin layer (`dsh.bundle` patch) — works on every platform. Reload the web UI and it is on.

### Option 2: GitHub installer (fallback)

No npm account and no git needed (falls back to a plain zip download).

**Windows (one command):**

```powershell
powershell -ExecutionPolicy Bypass -Command "Invoke-WebRequest 'https://github.com/Jihao2048/dsh-aqua-glass/raw/main/install.ps1' -OutFile install.ps1; .\install.ps1"
```

Installs the **latest release** by default. The script links the plugin into the profile's `node_modules` and registers `ui-aqua` in `cordis.patch.yml` (idempotent — safe to run again).

Pin a version or track the dev branch:

```powershell
.\install.ps1 -Version 'v1.1.0'   # a specific release
.\install.ps1 -Version 'main'     # the development branch
```

**macOS / Linux (manual, three steps):**

```sh
git clone --depth 1 --branch v1.4.0 https://github.com/Jihao2048/dsh-aqua-glass.git
ln -s "$PWD/DSH" "$DSH_HOME/profiles/node_modules/@deepseek-ai/dsh-client-ui-aqua"
```

then append to `$DSH_HOME/profiles/web/cordis.patch.yml`:

```yaml
- insert:
    - id: ui-aqua
      name: '@deepseek-ai/dsh-client-ui-aqua'
```

## Usage

Reload the web UI. Aqua is **on by default**; the master switch lives in **Settings → Plugins → Glass theme** (same shape as the other plugin cards), and every other control sits directly under **Settings → General → Appearance** (no title of its own): mode, blur/frost (Mica mode), fluid color, background brightness, backdrop (fluid/wallpaper) with its wallpaper controls, and the particle-whale toggle. With the master switch off, the whole control block under Appearance is hidden.

## Project status

Actively maintained. Currently targets **DeepSeek Harness 0.2.2**.

If a Harness update breaks loading or shifts the layout, please open an issue and attach the newest `crash-*-web-boot.log` from `%APPDATA%\@deepseek-ai\dsh-desktop\logs\`; it contains the full load error.

Known trade-offs:

- **Cursor glow and hover tilt are removed.** Both needed to rewrite interaction and transforms, which conflict with the new shell's fixed-position chrome (the sidebar toggle and the window titlebar).
- **The sidebar uses a solid-ish translucent fill instead of a backdrop blur.** `backdrop-filter` makes the column the containing block for the fixed-position toggle, which detaches it from the window chrome strip.
- **Bubbles and inline code use translucent fills instead of backdrop blur.** In a long conversation every bubble and every inline-code run would become its own compositing layer, and the blur measurably slows rendering.
- **Code keeps the stock monospace typeface** rather than following the interface font; coupling CJK interface faces into code reads poorly.

## Feedback and contributions

**Please open an issue rather than a pull request.**

An issue should cover:

- **The problem** — what you see and what you expect. Screenshots help for anything visual.
- **Versions** — your DSH version and plugin version.
- **Your read on it** — the cause you suspect and how you would fix it.

Pull requests are not accepted because every change in this repository has to be verified against a running Harness — layout and material changes in particular can only be checked by actually booting the shell and confirming the chrome geometry survived. Merging unverified changes carries too much risk, so please describe the problem and your approach and the maintainer will implement and verify it.

If a Harness update breaks loading, please also attach the newest `crash-*-web-boot.log` from `%APPDATA%\@deepseek-ai\dsh-desktop\logs\`; it holds the full load error and stack.

