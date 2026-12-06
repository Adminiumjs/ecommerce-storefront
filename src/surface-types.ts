/**
 * The nav contract's TYPES, and nothing else — the shape both `surface.json`
 * and the URL sync read.
 *
 * Split out of `urlSync.ts` for one concrete reason: `vite.config.ts` imports
 * the emitter, the emitter needs this shape, and the config is typechecked by
 * `tsconfig.node.json` with `lib: ES2023` and NO DOM. Importing the runtime
 * module from there put `window` into a program that has never heard of it, and
 * the errors named `urlSync.ts` rather than the config that caused them.
 *
 * So: types here (DOM-free, safe from either side), behaviour in `urlSync.ts`.
 * Synced byte-identically by `surface-build.sh`.
 */

/** One navigable screen, as both the emitter and the runtime see it. */
export interface SurfaceNavEntry<View extends string = string> {
  /** Stable id. Also the sidebar item's key — never renamed casually. */
  id: string;
  /**
   * Path under the surface's base, WITHOUT a leading slash: `invoices`,
   * `orders/open`. Relative because the base differs per placement —
   * `/apps/clients/staff/` path-hosted, `/` on a mapped domain, and
   * `/a/clients/` as seen by the dashboard — and only a relative path is the
   * same string in all three.
   */
  path: string;
  /** The app's own view id this path selects. */
  view: View;
  /** lucide icon NAME, kebab-case — never an imported component. The emitter
   *  runs in the Vite config, which must not pull the icon package. */
  icon?: string;
  /**
   * Which side this screen belongs to. The emitter writes one file per side
   * and filters on this, so the two `surface.json`s cannot disagree with the
   * `SCREENS` split they were built from.
   */
  side: 'staff' | 'customer';
  /**
   * A lens within the side, deliberately not a permission. Renders as a
   * separate sidebar item; the app decides what it means.
   */
  persona?: string;
  /**
   * The app's right a reader must hold to be offered the row
   * (`column:@settings.skin:update`): Adminium 0.3.91 offers it only to them
   * (0.3.89 named a table right only; an older one ignores it). The screen
   * still opens by its address.
   */
  requires?: string;
}

/**
 * A screen reached by a path that carries ONE parameter: `pages/<address>`.
 *
 * A nav entry names a whole path, so an owner's page at `pages/our-story`
 * matches none. A parameter entry names the path before the parameter and
 * what the parameter may be (`rest`: one segment, never a `/`). It has no
 * sidebar row: it is not in `SURFACE_NAV`, so `surface.json` never offers it.
 */
export interface SurfaceParamEntry<View extends string = string> {
  id: string;
  /** The path before the parameter, without slashes: `pages`. */
  path: string;
  view: View;
  side: 'staff' | 'customer';
  /** What the parameter may be (the whole segment, decoded). */
  rest: RegExp;
}
