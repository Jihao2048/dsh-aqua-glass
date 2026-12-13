/**
 * Aqua theme layer: one toggleable visual skin over the whole Web surface.
 * Everything this layer owns is an effect — token overrides ride the theme
 * service's override stack, the CSS hooks ride a `data-dsh-aqua` attribute on
 * <html> (the stylesheet only applies under it), the ambient scene and page
 * fades are mounted/removed with the layer — so switching the flag off (or
 * unloading the plugin) restores the stock UI exactly: no residue, no reload.
 *
 * The enable flag persists in localStorage: a client-only visual preference
 * (like the selected-session key), written and read by this plugin alone.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { ThemeTokenOverrides } from '@deepseek-ai/dsh-client-ui-theme/client'
// Type-only: pulls the locale plugin's Context merge (ctx.locale).
import type {} from '@deepseek-ai/dsh-client-locale/client'
import { ensureAmbientScene, removeAmbientScene, ensurePageFades, removePageFades } from './critters.ts'
import { attachFluidShader, SITE_FLUID_PARAMS, type FluidParams, type FluidShaderHandle } from './fluid-shader.ts'
import { fluidToneColors, HUE_BASE } from './fluid-tones.ts'
import { deleteVideoBlob, loadVideoBlob, loadVideoHandle } from './wallpaper-store.ts'
import { attachFluidInteractions } from './fluid-interactions.ts'
import { startSeamStamper } from './seam-stamper.ts'
import { mountWhale, type WhaleHandle } from './whale.ts'
import { mountMesh, type MeshHandle } from './mesh.ts'

/** html attribute selecting the Aqua layer: CSS hooks and ambient effects. */
export const AQUA_ATTRIBUTE = 'data-dsh-aqua'

/** localStorage key carrying the layer enable flag. */
export const AQUA_ENABLED_KEY = 'dsh.ui-aqua.enabled'

/** Default state when nothing is stored yet: on. */
export const DEFAULT_ENABLED = true

/** The layer's identity in the theme override stack (inspection-visible). */
const OVERRIDE_SOURCE = '@deepseek-ai/dsh-client-ui-aqua'

/**
 * Interface typeface: a per-glyph fallback chain, so Latin/CJK mixed text picks
 * each script's own face without any script detection.
 *
 * `font-family` fallback resolves glyph by glyph: a character is taken from
 * the first listed family that HAS that glyph, then the next, and so on. That
 * is what produces the mixed look — Space Grotesk has no CJK glyphs, so Latin
 * letters and digits stay in it while every CJK character falls through to the
 * first family below that covers it.
 *
 * Order matters, and the CJK block must stay AFTER the Latin faces:
 * 1. Space Grotesk (shipped with this plugin) — Latin, digits.
 * 2. Platform UI faces — Latin fallback, punctuation, emoji-adjacent glyphs.
 * 3. 荆南俊俊体 Bold — the user's own interface font, chosen in the bundled
 *    font plugin. It covers the CJK range, so Chinese text renders in it while
 *    English keeps Space Grotesk.
 * 4. Stock CJK system faces — only reached when a glyph is missing upstream,
 *    so the UI never falls back to a bare system default.
 */
const FONT_STACK = "'Space Grotesk Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', "
  + "'荆南俊俊体 Bold', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', "
  + "'Helvetica Neue', Helvetica, Arial, sans-serif"

/** Scheme-invariant override value (applied to both palettes). */
const both = (value: string): { light: string; dark: string } => ({ light: value, dark: value })


/**
 * Alias-token override layer.
 *
 * Two different token universes matter here and an earlier revision only
 * handled the first, which is why code blocks, tool output and skill cards
 * kept their stock opaque slabs on a see-through canvas:
 *
 * 1. `Theme.listTokens` publishes 14 names. Those are the ones the theme
 *    service accepts structurally, and the ones a *plugin-authoring* surface
 *    is expected to touch.
 * 2. The shell's own stylesheets consume ~60 names. They are NOT in the
 *    published set, but they are what actually paints the UI — the code block
 *    surface alone is `--dsw-alias-markdown-code-block`, read by chat, tool,
 *    skill, cordis and shortcuts.
 *
 * Any name here that the service does not know is dropped with a warning and
 * simply has no effect; unknown names therefore cost nothing. Values are
 * `{ light, dark }` pairs — the service rejects a bare string at runtime — so
 * the palette stays legible in both schemes.
 */
export const AQUA_TOKEN_OVERRIDES: ThemeTokenOverrides = {
  // Typography: Space Grotesk for Latin/digits, CJK keeps the system stack.
  '--dsw-font-family': both(FONT_STACK),

  // Base canvas the whole app paints on. TRANSPARENT on purpose: the fluid
  // board / wallpaper is injected at z-index -1, behind every element
  // background, so any opaque value here covers the ambient scene entirely
  // and leaves the glass panes with nothing to blur. The themed tint lives in
  // the body veil instead (see the canvas block in aqua.module.css).
  '--dsw-alias-bg-base': both('transparent'),
  // Raised surfaces: cards, panels, tool/file cards, message rows.
  //
  // TRANSLUCENT, not opaque. These are the surfaces stacked all over the
  // transcript (the "edited <file>" cards, tool cards, deliverable rows,
  // settings panels), so an opaque value made each one a white block punched
  // into the glass scene while the surrounding panes stayed clear. The alpha
  // matches the floating card recipe so a card and the pane it sits on read as
  // the same material.
  '--dsw-alias-bg-layer-1': {
    light: 'rgba(255, 255, 255, 0.52)',
    dark: 'rgba(20, 26, 36, 0.56)',
  },
  '--dsw-alias-bg-layer-2': {
    light: 'rgba(236, 242, 250, 0.46)',
    dark: 'rgba(30, 38, 52, 0.52)',
  },
  // Something between layer-1 and the platform module surface: the file/tool
  // card family reads `--dsw-alias-bg-module-platform` directly.
  '--dsw-alias-bg-module-platform': {
    light: 'rgba(255, 255, 255, 0.58)',
    dark: 'rgba(24, 31, 42, 0.6)',
  },
  // Menus, popovers, dialogs: these float ABOVE content rather than sitting in
  // it, so they keep more body than the in-flow cards while still reading as
  // glass.
  '--dsw-alias-bg-overlay': {
    light: 'rgba(234, 241, 249, 0.82)',
    dark: 'rgba(38, 51, 70, 0.86)',
  },
  // The approval card (the danger-command confirmation) and other major input
  // surfaces paint with this token. It was left at the stock opaque value, so
  // that card stayed a white slab sitting over the glass composer — the one
  // opaque panel left on the surface. Slightly more body than the in-flow
  // cards: it carries a decision the user must read.
  '--dsw-specific-input-major': {
    light: 'rgba(255, 255, 255, 0.72)',
    dark: 'rgba(26, 33, 45, 0.78)',
  },

  // Code surfaces: glass, not the stock opaque slabs.
  //
  // Three separate tokens paint the code family, and the sheet lives inside
  // the glass theme's clear canvas, so leaving them opaque made code the only
  // flat slabs on the page:
  //   - `inline-code`      the `backticks` pill inside prose
  //   - `code-block`       the fenced block body, and (through the theme) tool
  //                        output, skill cards and the cordis console
  //   - `code-block-banner` the fenced block's title strip
  // Each keeps a slight tint so syntax colors still sit on a readable panel;
  // only the alpha changes, so the light/dark hue balance stays intact.
  '--dsw-alias-markdown-inline-code': {
    light: 'rgba(255, 255, 255, 0.42)',
    dark: 'rgba(60, 68, 84, 0.42)',
  },
  '--dsw-alias-markdown-code-block': {
    light: 'rgba(255, 255, 255, 0.50)',
    dark: 'rgba(16, 22, 32, 0.56)',
  },
  '--dsw-alias-markdown-code-block-banner': {
    light: 'rgba(255, 255, 255, 0.58)',
    dark: 'rgba(22, 30, 42, 0.62)',
  },

  // Hairlines.
  '--dsw-alias-border-l1': { light: 'rgba(19, 45, 83, 0.08)', dark: 'rgba(148, 180, 220, 0.08)' },
  '--dsw-alias-border-l2': { light: 'rgba(19, 45, 83, 0.14)', dark: 'rgba(148, 180, 220, 0.15)' },

  // Ink.
  '--dsw-alias-label-primary': { light: '#13243E', dark: '#EAF2FC' },
  '--dsw-alias-label-secondary': { light: '#40597A', dark: '#AFC3DC' },

  // Accents and states.
  '--dsw-alias-brand-primary': { light: '#3F76D8', dark: '#6E9BE8' },
  '--dsw-alias-state-success-primary': { light: '#1E9E5A', dark: '#4ED08A' },
  '--dsw-alias-state-warn-primary': { light: '#B4760F', dark: '#E0A63C' },
  '--dsw-alias-state-error-primary': { light: '#C43333', dark: '#F2706E' },
  '--dsw-alias-state-idle-primary': { light: '#7E93AC', dark: '#6B829F' },

  // The sidebar column (and the window title-row background) goes
  // transparent: the floating glass panel paints its own fill on the column,
  // and the backdrop shows through the gap around it.
  '--dsw-specific-sidebar-fill': { light: 'transparent', dark: 'transparent' },
}

/**
 * Compatibility mode: the same palette, with the raised surfaces turned
 * translucent so the fluid/wallpaper backdrop shows through the STOCK layout.
 * Nothing here touches geometry — compat mode must never move a control.
 */
const COMPAT_SURFACE_OVERRIDES: ThemeTokenOverrides = {
  // Compat keeps the STOCK layout, so it also keeps an opaque canvas behind
  // it: its surfaces are only half-translucent, and letting the ambient scene
  // show through the frame as well made body text sit on moving fluid.
  '--dsw-alias-bg-base': { light: '#F4F8FD', dark: '#0C121B' },
  '--dsw-alias-bg-layer-1': { light: 'rgba(255, 255, 255, 0.55)', dark: 'rgba(17, 26, 39, 0.55)' },
  '--dsw-alias-bg-layer-2': { light: 'rgba(236, 242, 250, 0.5)', dark: 'rgba(22, 33, 48, 0.55)' },
  '--dsw-alias-bg-overlay': { light: 'rgba(220, 231, 244, 0.72)', dark: 'rgba(34, 51, 74, 0.72)' },
  '--dsw-alias-border-l2': { light: 'rgba(19, 45, 83, 0.2)', dark: 'rgba(148, 180, 220, 0.22)' },
}

/** Compatibility token layer: the palette plus the translucent surfaces. */
const COMPAT_TOKEN_OVERRIDES: ThemeTokenOverrides = { ...AQUA_TOKEN_OVERRIDES, ...COMPAT_SURFACE_OVERRIDES }

/** Read the persisted enable flag (absent storage means on). */
function readEnabled(): boolean {
  try {
    const raw = localStorage.getItem(AQUA_ENABLED_KEY)
    return raw === null ? DEFAULT_ENABLED : raw === 'true'
  } catch {
    return DEFAULT_ENABLED
  }
}

/** Persist the enable flag (storage failures keep the in-memory state). */
function writeEnabled(value: boolean): void {
  try {
    localStorage.setItem(AQUA_ENABLED_KEY, String(value))
  } catch {
    /* in-memory state still applies for this tab */
  }
}

/** Tunable layer knobs, persisted independently of the enable flag. */
export interface AquaSettings {
  /** Rendering mode: mica (frosted floating cards) or the stock layout with a generic glass material. */
  mode: 'mica' | 'compat'
  /** Glass backdrop blur radius, px. */
  blur: number
  /** Glass fill opacity, 0-100 (50 = the shipped look; drives the frost multiplier). */
  frost: number
  /** Fluid hue, degrees (0-360, continuous). */
  fluidHue: number
  /** Fluid depth, 0-100 (0 = deep saturated, 100 = pale light, continuous). */
  fluidDepth: number
  /** Background brightness, 0-100 (0 = pure black, 50 = transparent, 100 = pure white). */
  bgBrightness: number
  /** Backdrop source: the living fluid board or a custom wallpaper. */
  background: 'fluid' | 'wallpaper'
  /** Wallpaper image data URL (empty until one is picked). */
  wallpaper: string
  /** Particle whale in the chat area center (the harness hero fish). */
  whale: boolean
  /** Ambient marine life (fish / bubbles / plankton). */
  critters: boolean
  /** Interactive mesh (the site's dot-grid with pointer repel). */
  mesh: boolean
  /** Cursor spotlight glow that follows the pointer over the glass panes. */
  spotlight: boolean
  /** Hover press-down: the pane under the cursor sinks a touch (tactile depth). */
  press: boolean
  /** Wallpaper blur radius, px. */
  wallpaperBlur: number
  /** Wallpaper frost veil, 0-100. */
  wallpaperFrost: number
  /** Video wallpaper blur radius, px (0 = crisp, 40 = heavy acrylic). */
  videoBlur: number
  /** Video wallpaper brightness, 0-100 (100 = fully lit, 0 = deepest dim). */
  videoBrightness: number
}

/** Shipped defaults — what a first-time install sees (the tuned look). */
const SETTINGS_DEFAULTS: AquaSettings = {
  mode: 'mica',
  blur: 20,
  frost: 7,
  bgBrightness: 50,
  background: 'fluid',
  wallpaper: '',
  whale: true,
  critters: true,
  mesh: true,
  spotlight: true,
  press: true,
  fluidHue: 320,
  fluidDepth: 25,
  wallpaperBlur: 0,
  wallpaperFrost: 0,
  videoBlur: 6,
  videoBrightness: 45,
}

/** Numeric knob keys and their localStorage names. */
const NUMERIC_KEYS = {
  blur: 'dsh.ui-aqua.blur',
  frost: 'dsh.ui-aqua.frost',
  fluidHue: 'dsh.ui-aqua.fluidHue',
  fluidDepth: 'dsh.ui-aqua.fluidDepth',
  bgBrightness: 'dsh.ui-aqua.bgBrightness',
  wallpaperBlur: 'dsh.ui-aqua.wallpaperBlur',
  wallpaperFrost: 'dsh.ui-aqua.wallpaperFrost',
  videoBlur: 'dsh.ui-aqua.videoBlur',
  videoBrightness: 'dsh.ui-aqua.videoBrightness',
} as const
type NumericKey = keyof typeof NUMERIC_KEYS

const MODE_KEY = 'dsh.ui-aqua.mode'
const BACKGROUND_KEY = 'dsh.ui-aqua.background'
const WALLPAPER_KEY = 'dsh.ui-aqua.wallpaper'
const WHALE_KEY = 'dsh.ui-aqua.whale'
const CRITTERS_KEY = 'dsh.ui-aqua.critters'
const MESH_KEY = 'dsh.ui-aqua.mesh'
const SPOTLIGHT_KEY = 'dsh.ui-aqua.spotlight'
const PRESS_KEY = 'dsh.ui-aqua.press'

/** Clamp a numeric knob into its sane range. */
function clampSetting(key: NumericKey, value: number): number {
  const max = key === 'blur' || key === 'wallpaperBlur' || key === 'videoBlur' ? 40
    : key === 'frost' || key === 'wallpaperFrost' || key === 'bgBrightness' || key === 'videoBrightness' ? 100
      : 360
  return Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : SETTINGS_DEFAULTS[key]
}

/** Read one numeric knob from localStorage (absent/parse failure means the default). */
function readSetting(key: NumericKey): number {
  try {
    const raw = localStorage.getItem(NUMERIC_KEYS[key])
    return raw === null ? SETTINGS_DEFAULTS[key] : clampSetting(key, Number(raw))
  } catch {
    return SETTINGS_DEFAULTS[key]
  }
}

/** Persist one numeric knob (storage failures keep the in-memory state). */
function writeSetting(key: NumericKey, value: number): void {
  try {
    localStorage.setItem(NUMERIC_KEYS[key], String(value))
  } catch {
    /* in-memory state still applies for this tab */
  }
}

/** Read the backdrop source ('fluid' or 'wallpaper'). */
function readBackground(): 'fluid' | 'wallpaper' {
  try {
    return localStorage.getItem(BACKGROUND_KEY) === 'wallpaper' ? 'wallpaper' : 'fluid'
  } catch {
    return 'fluid'
  }
}

/** Persist the backdrop source. */
function writeBackground(value: 'fluid' | 'wallpaper'): void {
  try {
    localStorage.setItem(BACKGROUND_KEY, value)
  } catch {
    /* in-memory state still applies */
  }
}

/** Read the rendering mode ('mica' or 'compat'; legacy 'float'/'liquid'
 *  values migrate to 'mica'). */
function readMode(): 'mica' | 'compat' {
  try {
    const stored = localStorage.getItem(MODE_KEY)
    if (stored === 'compat') return 'compat'
    return 'mica'
  } catch {
    return 'mica'
  }
}

/** Persist the rendering mode. */
function writeMode(value: 'mica' | 'compat'): void {
  try {
    localStorage.setItem(MODE_KEY, value)
  } catch {
    /* in-memory state still applies */
  }
}

/** Read the wallpaper data URL (absent/oversized means empty). */
function readWallpaper(): string {
  try {
    return localStorage.getItem(WALLPAPER_KEY) ?? ''
  } catch {
    return ''
  }
}

/** Persist the wallpaper data URL (quota failures keep it in memory only). */
function writeWallpaper(value: string): void {
  try {
    localStorage.setItem(WALLPAPER_KEY, value)
  } catch {
    /* in-memory state still applies for this tab */
  }
}

/** Read the particle-whale flag (absent means on). */
function readWhale(): boolean {
  try {
    const raw = localStorage.getItem(WHALE_KEY)
    return raw === null ? true : raw === 'true'
  } catch {
    return true
  }
}

/** Persist the particle-whale flag. */
function writeWhale(value: boolean): void {
  try {
    localStorage.setItem(WHALE_KEY, String(value))
  } catch {
    /* in-memory state still applies for this tab */
  }
}

/** Read the critters flag (absent means on). */
function readCritters(): boolean {
  try {
    const raw = localStorage.getItem(CRITTERS_KEY)
    return raw === null ? true : raw === 'true'
  } catch {
    return true
  }
}

/** Persist the critters flag. */
function writeCritters(value: boolean): void {
  try {
    localStorage.setItem(CRITTERS_KEY, String(value))
  } catch {
    /* in-memory state still applies for this tab */
  }
}

/** Read the interactive-mesh flag (absent means on). */
function readMesh(): boolean {
  try {
    const raw = localStorage.getItem(MESH_KEY)
    return raw === null ? true : raw === 'true'
  } catch {
    return true
  }
}

/** Persist the interactive-mesh flag. */
function writeMesh(value: boolean): void {
  try {
    localStorage.setItem(MESH_KEY, String(value))
  } catch {
    /* in-memory state still applies for this tab */
  }
}

/** Read the cursor-spotlight flag (absent means on). */
function readSpotlight(): boolean {
  try {
    const raw = localStorage.getItem(SPOTLIGHT_KEY)
    return raw === null ? true : raw === 'true'
  } catch {
    return true
  }
}

/** Persist the cursor-spotlight flag. */
function writeSpotlight(value: boolean): void {
  try {
    localStorage.setItem(SPOTLIGHT_KEY, String(value))
  } catch {
    /* in-memory state still applies for this tab */
  }
}

/** Read the hover-press flag (absent means on). */
function readPress(): boolean {
  try {
    // One-shot migration: the entrance-rise key from the earlier iteration
    // never shipped — drop it so no stale preference lingers.
    localStorage.removeItem('dsh.ui-aqua.entrance')
    const raw = localStorage.getItem(PRESS_KEY)
    return raw === null ? true : raw === 'true'
  } catch {
    return true
  }
}

/** Persist the hover-press flag. */
function writePress(value: boolean): void {
  try {
    localStorage.setItem(PRESS_KEY, String(value))
  } catch {
    /* in-memory state still applies for this tab */
  }
}

/** Current scheme from the presenter-owned body attribute. */
function activeScheme(): 'light' | 'dark' {
  return document.body.hasAttribute('data-ds-dark-theme') ? 'dark' : 'light'
}

/**
 * Owns the Aqua layer lifecycle: reads the durable enable flag, and applies /
 * retracts every layer on change. Cross-tab flips arrive through the storage
 * event; every subscription and mounted effect are released when the plugin
 * fiber is disposed.
 */
export class AquaLayer {
  private enabled = false
  private settings: AquaSettings = { ...SETTINGS_DEFAULTS }
  /** Resolved palette scheme: dark = the brightness knob darkens, light = it brightens. */
  private dark = false
  private tokenDisposer: (() => void) | undefined
  private mainFluid: FluidShaderHandle | undefined
  private interactionDisposer: (() => void) | undefined
  private themeListener: (() => void) | undefined
  private seamDisposer: (() => void) | undefined
  private whaleHandle: WhaleHandle | undefined
  private meshHandle: MeshHandle | undefined
  /** Object URL of the current large-video wallpaper (revoked on replace). */
  private videoObjectUrl: string | undefined
  /** IndexedDB id backing the current object URL (guards against reloads). */
  private videoBlobId: string | undefined
  private readonly ctx: Context

  /**
   * @param ctx - owning client context.
   */
  constructor(ctx: Context) {
    this.ctx = ctx
    ctx.effect(() => {
      const onStorage = (event: StorageEvent): void => {
        if (event.key === AQUA_ENABLED_KEY) {
          this.enabled = readEnabled()
          this.sync()
        }
        const key = event.key
        if (key !== null && (key in NUMERIC_KEYS || key === BACKGROUND_KEY || key === WALLPAPER_KEY || key === MODE_KEY || key === WHALE_KEY || key === CRITTERS_KEY || key === MESH_KEY || key === SPOTLIGHT_KEY || key === PRESS_KEY)) {
          this.reloadSettings()
          if (this.enabled) { this.applySettings(); this.applyTokens(); this.applyFluidPalettes(); this.syncWhale() }
        }
      }
      window.addEventListener('storage', onStorage)
      // Follow the Appearance switch: the brightness knob's half-range and
      // the overlay direction flip with the resolved scheme (`system` follows
      // the OS). Runs even while disabled so the settings row stays correct.
      this.themeListener = this.ctx.on('theme/change', () => {
        this.dark = this.resolveScheme()
        this.whaleHandle?.setDark(this.dark)
        if (this.enabled) {
          this.applySettings()
          this.applyFluidPalettes()
        }
      })
      return () => {
        window.removeEventListener('storage', onStorage)
        this.themeListener?.()
        this.themeListener = undefined
        this.unmount()
      }
    }, 'ui-aqua: layer lifecycle')
    this.enabled = readEnabled()
    this.reloadSettings()
    this.dark = this.resolveScheme()
    this.sync()
  }

  /** Current enable state (the settings row mirrors this). */
  getEnabled(): boolean {
    return this.enabled
  }

  /** Current knob values (the settings row mirrors these). */
  getSettings(): AquaSettings {
    return { ...this.settings }
  }

  /** Whether the resolved palette is dark (the brightness knob darkens). */
  getDark(): boolean {
    return this.dark
  }

  /** Resolved scheme from the theme service (falls back to the body attribute). */
  private resolveScheme(): boolean {
    try {
      return this.ctx.theme.getTheme().active.colorScheme === 'dark'
    } catch {
      return activeScheme() === 'dark'
    }
  }

  /** Re-read every knob from localStorage into memory. */
  private reloadSettings(): void {
    try {
      // One-shot cleanup: knobs from reverted iterations never shipped.
      localStorage.removeItem('dsh.ui-aqua.tilt')
      localStorage.removeItem('dsh.ui-aqua.lens')
      localStorage.removeItem('dsh.ui-aqua.fluidTone')
    } catch {
      /* ignore */
    }
    this.settings = {
      mode: readMode(),
      blur: readSetting('blur'),
      frost: readSetting('frost'),
      fluidHue: readSetting('fluidHue'),
      fluidDepth: readSetting('fluidDepth'),
      bgBrightness: readSetting('bgBrightness'),
      background: readBackground(),
      wallpaper: readWallpaper(),
      whale: readWhale(),
      critters: readCritters(),
      mesh: readMesh(),
      spotlight: readSpotlight(),
      press: readPress(),
      wallpaperBlur: readSetting('wallpaperBlur'),
      wallpaperFrost: readSetting('wallpaperFrost'),
      videoBlur: readSetting('videoBlur'),
      videoBrightness: readSetting('videoBrightness'),
    }
  }

  /** Flip the layer: persist, then apply or retract every owned effect. */
  setEnabled(value: boolean): void {
    if (value === this.enabled) return
    this.enabled = value
    writeEnabled(value)
    this.sync()
  }

  /** Set the rendering mode ('mica' or 'compat'). */
  setMode(value: 'mica' | 'compat'): void {
    if (value === this.settings.mode) return
    this.settings.mode = value
    writeMode(value)
    if (this.enabled) { this.applySettings(); this.applyTokens() }
  }

  /** Set the glass blur radius (px). */
  setBlur(value: number): void {
    const next = clampSetting('blur', value)
    if (next === this.settings.blur) return
    this.settings.blur = next
    writeSetting('blur', next)
    if (this.enabled) this.applySettings()
  }

  /** Set the glass frost amount (0-100). */
  setFrost(value: number): void {
    const next = clampSetting('frost', value)
    if (next === this.settings.frost) return
    this.settings.frost = next
    writeSetting('frost', next)
    if (this.enabled) this.applySettings()
  }

  /** Set the fluid hue (degrees, continuous). */
  setFluidHue(value: number): void {
    const next = clampSetting('fluidHue', value)
    if (next === this.settings.fluidHue) return
    this.settings.fluidHue = next
    writeSetting('fluidHue', next)
    if (this.enabled) {
      this.applySettings()
      this.applyFluidPalettes()
    }
  }

  /** Set the fluid depth (0-100, continuous: deep ↔ pale). */
  setFluidDepth(value: number): void {
    const next = clampSetting('fluidDepth', value)
    if (next === this.settings.fluidDepth) return
    this.settings.fluidDepth = next
    writeSetting('fluidDepth', next)
    if (this.enabled) this.applyFluidPalettes()
  }

  /** Set the background brightness (0-100: 0 = pure black, 50 = transparent, 100 = pure white). */
  setBgBrightness(value: number): void {
    const next = clampSetting('bgBrightness', value)
    if (next === this.settings.bgBrightness) return
    this.settings.bgBrightness = next
    writeSetting('bgBrightness', next)
    if (this.enabled) this.applySettings()
  }

  /** Set the backdrop source (fluid board or custom wallpaper). */
  setBackground(value: 'fluid' | 'wallpaper'): void {
    if (value === this.settings.background) return
    this.settings.background = value
    writeBackground(value)
    if (this.enabled) this.applySettings()
  }

  /** Set the wallpaper image (a data URL; empty clears it) or a large video
   *  (`idb:<id>` marker whose blob lives in IndexedDB). */
  setWallpaper(value: string): void {
    const previous = this.settings.wallpaper
    this.settings.wallpaper = value
    writeWallpaper(value)
    if (previous.startsWith('idb:') && value !== previous) {
      void deleteVideoBlob(previous.slice(4))
    }
    if (!value.startsWith('idb:') && this.videoObjectUrl !== undefined) {
      URL.revokeObjectURL(this.videoObjectUrl)
      this.videoObjectUrl = undefined
      this.videoBlobId = undefined
    }
    if (this.enabled) this.applySettings()
  }

  /** Set the particle-whale flag (chat-area center decoration). */
  setWhale(value: boolean): void {
    if (value === this.settings.whale) return
    this.settings.whale = value
    writeWhale(value)
    if (this.enabled) this.syncWhale()
  }

  /** Set the ambient marine-life flag (fish / bubbles / plankton). */
  setCritters(value: boolean): void {
    if (value === this.settings.critters) return
    this.settings.critters = value
    writeCritters(value)
    if (this.enabled) this.applySettings()
  }

  /** Set the interactive-mesh flag (dot-grid decoration). */
  setMesh(value: boolean): void {
    if (value === this.settings.mesh) return
    this.settings.mesh = value
    writeMesh(value)
    if (this.enabled) this.syncMesh()
  }

  /** Set the cursor-spotlight flag (pointer-tracking glass glow). */
  setSpotlight(value: boolean): void {
    if (value === this.settings.spotlight) return
    this.settings.spotlight = value
    writeSpotlight(value)
    if (this.enabled) this.applySettings()
  }

  /** Set the hover-press flag (pane sinks a touch under the cursor). */
  setPress(value: boolean): void {
    if (value === this.settings.press) return
    this.settings.press = value
    writePress(value)
    if (this.enabled) this.applySettings()
  }

  /** Set the wallpaper blur radius (px). */
  setWallpaperBlur(value: number): void {
    const next = clampSetting('wallpaperBlur', value)
    if (next === this.settings.wallpaperBlur) return
    this.settings.wallpaperBlur = next
    writeSetting('wallpaperBlur', next)
    if (this.enabled) this.applySettings()
  }

  /** Set the wallpaper frost veil (0-100). */
  setWallpaperFrost(value: number): void {
    const next = clampSetting('wallpaperFrost', value)
    if (next === this.settings.wallpaperFrost) return
    this.settings.wallpaperFrost = next
    writeSetting('wallpaperFrost', next)
    if (this.enabled) this.applySettings()
  }

  /** Set the video wallpaper blur radius (px). */
  setVideoBlur(value: number): void {
    const next = clampSetting('videoBlur', value)
    if (next === this.settings.videoBlur) return
    this.settings.videoBlur = next
    writeSetting('videoBlur', next)
    if (this.enabled) this.applySettings()
  }

  /** Set the video wallpaper brightness (0-100, 100 = fully lit). */
  setVideoBrightness(value: number): void {
    const next = clampSetting('videoBrightness', value)
    if (next === this.settings.videoBrightness) return
    this.settings.videoBrightness = next
    writeSetting('videoBrightness', next)
    if (this.enabled) this.applySettings()
  }

  /** After the user re-grants file access (选择视频 click on an fsa: video),
   *  drop the mount guard and re-apply so the file is re-read and played. */
  authorizeVideo(): void {
    if (this.videoObjectUrl !== undefined) {
      URL.revokeObjectURL(this.videoObjectUrl)
      this.videoObjectUrl = undefined
    }
    this.videoBlobId = undefined
    if (this.enabled) this.applySettings()
  }

  private sync(): void {
    if (this.enabled) this.mount()
    else this.unmount()
  }

  /** Write the knob-driven CSS variables and mode attributes onto <html>. */
  private applySettings(): void {
    const style = document.documentElement.style
    style.setProperty('--dsh-aqua-blur', `${this.settings.blur}px`)
    // Frost 0-100 → a 0-1.4 alpha multiplier (50 = 1x). Capped so max frost
    // stays translucent frosted glass instead of collapsing to a solid
    // opaque slab (the dark card would otherwise hit 100% and read as solid
    // navy).
    style.setProperty('--dsh-aqua-frost', String(Math.min(this.settings.frost / 50, 1.4)))
    // The new-session button's frost rides the same knob, +20 points.
    style.setProperty('--dsh-aqua-surface-frost', String(Math.min((this.settings.frost + 20) / 50, 1.4)))
    // The cursor glow follows the fluid tone — same hue as the bloom stops,
    // so 色调 320 glows the same cyan-blue as the water.
    const glowHue = ((this.settings.fluidHue + HUE_BASE) % 360 + 360) % 360
    style.setProperty('--dsh-aqua-spot-color', this.dark
      ? `hsla(${glowHue}, 90%, 62%, 0.17)`
      : `hsla(${glowHue}, 90%, 45%, 0.16)`)
    style.setProperty('--dsh-aqua-wallpaper-blur', `${this.settings.wallpaperBlur}px`)
    style.setProperty('--dsh-aqua-wallpaper-frost', String(this.settings.wallpaperFrost / 100))
    // Video wallpaper: blur rides the video's own filter; brightness drives
    // the scrim veil's alpha (100 = fully lit / no veil, 0 = deepest dim,
    // capped at 0.65 so the film never goes fully black).
    style.setProperty('--dsh-aqua-video-blur', `${this.settings.videoBlur}px`)
    style.setProperty('--dsh-aqua-video-dim', String(((100 - this.settings.videoBrightness) / 100) * 0.65))
    // Background brightness: dark mode darkens (0 = pure black, 50 = off),
    // light mode brightens (50 = off, 100 = pure white) — the knob's range
    // and the overlay direction both follow the resolved scheme.
    const dark = this.dark
    style.setProperty('--dsh-aqua-brightness-black', String(dark ? Math.max(0, (50 - this.settings.bgBrightness) / 50) : 0))
    style.setProperty('--dsh-aqua-brightness-white', String(dark ? 0 : Math.max(0, (this.settings.bgBrightness - 50) / 50)))

    // Rendering mode: the float rules key off data-dsh-float; the compat
    // (generic glass) rules key off data-dsh-compat.
    const compat = this.settings.mode === 'compat'
    document.documentElement.toggleAttribute('data-dsh-float', !compat)
    document.documentElement.toggleAttribute('data-dsh-compat', compat)

    // Backdrop source: flip the ambient container between fluid and wallpaper.
    const ambient = document.querySelector<HTMLElement>('[data-dsh-aqua-ambient]')
    if (ambient !== null) ambient.dataset.background = this.settings.background
    if (ambient !== null) ambient.dataset.critters = this.settings.critters ? 'on' : 'off'
    // The wallpaper may be an image or a video: images and small videos are
    // data URLs; large videos are `idb:<id>` markers (blob in IndexedDB);
    // File System Access videos are `fsa:<name>` markers (the handle lives
    // in IndexedDB and re-reads the original file).
    const wallpaper = this.settings.wallpaper
    const isVideo = wallpaper.startsWith('data:video/') || wallpaper.startsWith('idb:') || wallpaper.startsWith('fsa:')
    const wallpaperLayer = document.querySelector<HTMLElement>('[data-dsh-aqua-wallpaper-layer]')
    if (wallpaperLayer !== null) {
      wallpaperLayer.dataset.background = this.settings.background
      wallpaperLayer.dataset.media = isVideo ? 'video' : 'image'
    }
    // Mirror the wallpaper state onto <html> so the stylesheet can scope
    // video-mode readability rules (bubble plates) without touching the app.
    const wallpaperOn = this.settings.background === 'wallpaper' && wallpaper !== ''
    document.documentElement.toggleAttribute('data-dsh-aqua-wallpaper', wallpaperOn)
    if (wallpaperOn) {
      document.documentElement.setAttribute('data-dsh-aqua-media', isVideo ? 'video' : 'image')
    } else {
      document.documentElement.removeAttribute('data-dsh-aqua-media')
    }
    const img = document.querySelector<HTMLImageElement>('[data-dsh-aqua-wallpaper-img]')
    if (img !== null) {
      if (this.settings.background === 'wallpaper' && wallpaper !== '' && !isVideo) {
        img.src = wallpaper
      } else {
        img.removeAttribute('src')
      }
    }
    const video = document.querySelector<HTMLVideoElement>('[data-dsh-aqua-wallpaper-video]')
    if (video !== null) {
      if (this.settings.background === 'wallpaper' && isVideo) {
        if (wallpaper.startsWith('idb:')) {
          const id = wallpaper.slice(4)
          if (this.videoBlobId === id && this.videoObjectUrl !== undefined) {
            // Already mounted — never reload/revoke on repeated applySettings
            // runs (knob tweaks would otherwise restart the video).
          } else {
            void loadVideoBlob(id).then((blob) => {
              if (blob === null) return
              if (this.settings.wallpaper !== wallpaper) return // stale load
              const url = URL.createObjectURL(blob)
              if (this.videoObjectUrl !== undefined) URL.revokeObjectURL(this.videoObjectUrl)
              this.videoObjectUrl = url
              this.videoBlobId = id
              video.setAttribute('src', url)
              this.configureWallpaperVideo(video)
            })
          }
        } else if (wallpaper.startsWith('fsa:')) {
          if (this.videoBlobId === wallpaper && this.videoObjectUrl !== undefined) {
            // Already mounted — knob tweaks must not reload the file.
          } else {
            void loadVideoHandle().then(async (handle) => {
              if (handle === null) return
              if (this.settings.wallpaper !== wallpaper) return // stale load
              try {
                // The browser remembers the file authorization; only a live
                // grant lets us re-read the original file automatically.
                const permission = await handle.queryPermission({ mode: 'read' })
                if (permission !== 'granted') return // re-authorize on 选择视频 click
                const file = await handle.getFile()
                const url = URL.createObjectURL(file)
                if (this.videoObjectUrl !== undefined) URL.revokeObjectURL(this.videoObjectUrl)
                this.videoObjectUrl = url
                this.videoBlobId = wallpaper
                video.setAttribute('src', url)
                this.configureWallpaperVideo(video)
              } catch {
                /* file moved/deleted or access revoked — stays empty until re-picked */
              }
            })
          }
        } else if (video.getAttribute('src') !== wallpaper) {
          video.setAttribute('src', wallpaper)
          this.configureWallpaperVideo(video)
        }
      } else {
        video.pause()
        video.removeAttribute('src')
        video.load()
      }
    }
  }

  /** The wallpaper plays as a plain <video> element (the browser's own
   *  decoder, no player chrome at all): looping on, cover fill via CSS, and
   *  autoplay with a muted fallback where policy requires it. A direct
   *  element (not an iframe) keeps backdrop-filter working over it, so the
   *  glass panels stay frosted above the video. */
  private configureWallpaperVideo(video: HTMLVideoElement): void {
    video.loop = true
    if (!video.paused) return
    void video.play().catch(() => {
      // Autoplay policy blocked unmuted playback — mute and retry.
      video.muted = true
      void video.play().catch(() => { /* ignore */ })
    })
  }

  /** Apply the mode's token layer (floating palette, or translucent compat). */
  private applyTokens(): void {
    this.tokenDisposer?.()
    this.tokenDisposer = this.ctx.theme.overrideTokens(
      OVERRIDE_SOURCE,
      this.settings.mode === 'compat' ? COMPAT_TOKEN_OVERRIDES : AQUA_TOKEN_OVERRIDES,
    )
  }

  private mount(): void {
    document.documentElement.setAttribute(AQUA_ATTRIBUTE, '')
    ensureAmbientScene()
    ensurePageFades()
    this.applySettings()
    this.applyTokens()
    this.mountFluid()
    this.startSeamStamper()
    this.syncWhale()
    this.syncMesh()
  }

  /** Mount or drop the particle whale to match enabled + the whale flag. */
  private syncWhale(): void {
    if (this.enabled && this.settings.whale) {
      if (this.whaleHandle !== undefined) return
      const ambient = document.querySelector<HTMLElement>('[data-dsh-aqua-ambient]')
      if (ambient === null) return
      this.whaleHandle = mountWhale(ambient, this.dark)
    } else {
      this.whaleHandle?.dispose()
      this.whaleHandle = undefined
    }
  }

  /** Mount or drop the interactive mesh to match enabled + the mesh flag. */
  private syncMesh(): void {
    if (this.enabled && this.settings.mesh) {
      if (this.meshHandle !== undefined) return
      const ambient = document.querySelector<HTMLElement>('[data-dsh-aqua-ambient]')
      if (ambient === null) return
      this.meshHandle = mountMesh(ambient)
    } else {
      this.meshHandle?.dispose()
      this.meshHandle = undefined
    }
  }

  private unmount(): void {
    document.documentElement.removeAttribute(AQUA_ATTRIBUTE)
    document.documentElement.removeAttribute('data-dsh-float')
    document.documentElement.removeAttribute('data-dsh-compat')
    document.documentElement.removeAttribute('data-dsh-aqua-wallpaper')
    document.documentElement.removeAttribute('data-dsh-aqua-media')
    this.whaleHandle?.dispose()
    this.whaleHandle = undefined
    this.meshHandle?.dispose()
    this.meshHandle = undefined
    this.tokenDisposer?.()
    this.tokenDisposer = undefined
    if (this.videoObjectUrl !== undefined) {
      URL.revokeObjectURL(this.videoObjectUrl)
      this.videoObjectUrl = undefined
      this.videoBlobId = undefined
    }
    this.teardownFluid()
    removeAmbientScene()
    removePageFades()
    this.seamDisposer?.()
    this.seamDisposer = undefined
  }

  /** Attach the fluid shader and the interaction feeds. */
  private mountFluid(): void {
    const mainCanvas = document.querySelector<HTMLCanvasElement>('[data-dsh-aqua-fluid-canvas]')
    try {
      if (mainCanvas !== null) this.mainFluid = attachFluidShader(mainCanvas, this.fluidParams())
      // Palette follows the Appearance switch via the layer-lifecycle
      // `theme/change` listener (which also refreshes the brightness overlay).
      this.applyFluidPalettes()
      if (this.mainFluid !== undefined && mainCanvas !== null) {
        this.interactionDisposer = attachFluidInteractions({
          main: this.mainFluid,
          mainCanvas,
        })
      }
    } catch {
      // A GPU / driver failure must never take the glass theme down with it:
      // the ambient CSS wash still paints, only the WebGL water is skipped.
      this.mainFluid = undefined
    }
  }

  private teardownFluid(): void {
    this.interactionDisposer?.()
    this.interactionDisposer = undefined
    this.mainFluid?.dispose()
    this.mainFluid = undefined
  }

  private fluidParams(): FluidParams {
    // Continuous hue + depth drive the palette through HSL interpolation —
    // the depth lives in the colors, so the canvas needs no global filter.
    return { ...SITE_FLUID_PARAMS, ...fluidToneColors(this.dark, this.settings.fluidHue, this.settings.fluidDepth) }
  }

  private applyFluidPalettes(): void {
    this.mainFluid?.setParams(this.fluidParams())
  }

  /** Stamp the data-* seams the stylesheet keys off (self-contained mode). */
  private startSeamStamper(): void {
    if (this.seamDisposer !== undefined) return
    this.seamDisposer = startSeamStamper()
  }

}

