/**
 * Aqua theme-layer plugin, Host half.
 *
 * The theme itself is a browser-only visual layer: every token override, DOM
 * hook and ambient effect is owned by the client bundle, discovered through the
 * package's `dsh.client` declaration. This Host entry exists so the Loader row
 * has a node-side plugin to activate, and it exports the two things Cordis
 * needs from one:
 *
 * - `name`  — the plugin identifier. Without it the row is inserted but never
 *             reaches `active`; the symptom is a Loader entry that reads
 *             `status: inactive` while everything else looks installed.
 * - `apply` — a no-op body. There is no host-side configuration to load: the
 *             enable flag is a browser-local preference (localStorage), and
 *             the settings surfaces are registered by the client half.
 *
 * No `inject`: requiring a service here would leave the row pending in any
 * composition that does not provide it, and this row must activate everywhere
 * the web surface does.
 */

/** Cordis plugin identifier for the Loader row. */
export const name = 'client-ui-aqua'

/** Host plugin body — this surface plugin owns no host-side behavior. */
export function apply(): void {}
