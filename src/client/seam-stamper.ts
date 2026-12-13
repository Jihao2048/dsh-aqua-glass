/**
 * Runtime seam stamper.
 *
 * The Aqua stylesheet must hang off DOM that survives framework updates. This
 * module attaches one `data-dsh-aqua-*` hook per surface, resolved from the
 * attributes the shell already sets on its own elements — never from hashed
 * CSS-module class names, which change between builds, and never by moving
 * anything.
 *
 * Why it stamps instead of styling those attributes directly: the hooks are
 * namespaced to this plugin, so the stylesheet can be gated on them and the
 * whole theme disappears cleanly when the layer flips off. The stamped
 * attributes are inert on their own.
 *
 * The selectors below are the shell's own published hooks:
 * - `[data-phase]` — the conversation view container (`hero` / `active`).
 * - `[data-composer-card]` — the composer card.
 * - `[data-composer-dock]` — the stats band docked under the composer.
 * - `[data-conversation-header-*]` — the session header row parts.
 * - `[data-sidebar-toggle]` / `[data-sidebar-opener]` — sidebar controls.
 * - `[data-message-bubble]` — a chat message bubble.
 *
 * Stamps are idempotent and the observer only reacts to added nodes, so a
 * long session does not re-scan the document on every keystroke.
 */

interface Seam {
  /** Attribute to stamp (bare name; value is always ''). */
  readonly attribute: string
  /** CSS selector for the element(s) to stamp. */
  readonly selector: string
  /** Stamp only the first (topmost) match, not every descendant match. */
  readonly first?: boolean
}

const SEAMS: readonly Seam[] = [
  // Sidebar column (README: the sidebar is one of the frosted panes). The
  // column itself is the frame's grid cell; the seam goes on it so the fill,
  // radius and shadow land on the whole pane. Nothing here changes its box —
  // the shell measures this column for its window-chrome strip.
  { attribute: 'data-dsh-aqua-sidebar', selector: '[class*="sidebarCol"]', first: true },

  // Session header row (title, tabs, actions). The seam is the whole
  // `<header>` element, not one of its inner divs: the inner
  // `data-conversation-header-leading` only wraps the leading controls, and
  // styling that would leave the title and utilities outside the card.
  { attribute: 'data-dsh-aqua-header', selector: 'header', first: true },

  // Composer card and its docked stats band, fused into one glass piece.
  { attribute: 'data-dsh-aqua-composer', selector: '[data-composer-card]', first: true },
  { attribute: 'data-dsh-aqua-dock', selector: '[data-composer-dock]', first: true },

  // The conversation body and its scrollport.
  { attribute: 'data-dsh-aqua-body', selector: '[data-conversation-content]', first: true },
  { attribute: 'data-dsh-aqua-scroll', selector: '[data-conversation-scroll]', first: true },

  // Chat bubbles (the raised-surface seam inside the transcript).
  { attribute: 'data-dsh-aqua-bubble', selector: '[data-message-bubble]' },

  // Trajectory view, when the user switches to it.
  { attribute: 'data-dsh-aqua-trajectory', selector: '[data-conversation-composer-overlay]', first: true },
]

function stamp(seam: Seam): void {
  if (seam.first) {
    const el = document.querySelector(seam.selector)
    if (el !== null && !el.hasAttribute(seam.attribute)) el.setAttribute(seam.attribute, '')
    return
  }
  for (const el of document.querySelectorAll(seam.selector)) {
    if (!el.hasAttribute(seam.attribute)) el.setAttribute(seam.attribute, '')
  }
}

function stampAll(): void {
  for (const seam of SEAMS) stamp(seam)
}

/**
 * Stamp the seams once, then keep them stamped as React mounts new nodes.
 * @returns a disposer that disconnects the observer.
 */
export function startSeamStamper(): () => void {
  stampAll()
  // A childList-only observer misses nothing that matters here: every seam is
  // a newly MOUNTED element, and React never turns an existing plain div into
  // a composer card.
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.addedNodes.length === 0) continue
      stampAll()
      return
    }
  })
  observer.observe(document.documentElement, { childList: true, subtree: true })
  return () => { observer.disconnect() }
}
