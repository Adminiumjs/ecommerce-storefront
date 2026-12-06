/**
 * The owner's Landing pages as the shop holds them (`pages-read.ts`): the
 * live ones its nav, phone menu and footer name, in Adminium's order, and
 * each page read by its address as it is opened (undefined while it is read,
 * null for none: a draft, a page switched off and one never made are one
 * answer). All read again when the tab is shown again (`ShopApp.tsx`), so a
 * page switched on or off meanwhile shows. A door that serves none (no
 * Landing pages add-on, a surface that keeps visitors out) has no pages, and
 * every `/pages/<address>` is the not-found page, or the worn skin package's
 * own page of that address.
 */
import { isPageAddress } from "@adminiumjs/skin-kit";
import { create } from "zustand";

import type { PageEntry, ServedPage } from "./pages-read.ts";
import { useShop } from "./store.ts";

interface PagesState {
  /** The live pages, in Adminium's order; none until the first answer. */
  list: PageEntry[];
  /** Each page read so far by its address: undefined while it is read, null for none. */
  read: Record<string, ServedPage | null | undefined>;
}

const NONE: PageEntry[] = [];

export const usePages = create<PagesState>(() => ({ list: NONE, read: {} }));

const get = usePages.getState;
const set = usePages.setState;

/** The live pages, read (again): none on a door that serves none, and none for a read that fails. */
export async function readPageList(): Promise<void> {
  const port = useShop.getState().port;
  const list = port?.landingPages === undefined ? NONE : await port.landingPages().catch(() => NONE);
  // None stays the one empty list: a shop with no pages draws nothing new.
  if (list.length === 0 && get().list === NONE) return;
  set({ list: list.length === 0 ? NONE : list });
}

/** A page by its address, read once while it is held: null at once for an address no page can have. */
export async function readPage(address: string): Promise<void> {
  if (Object.hasOwn(get().read, address)) return;
  const port = useShop.getState().port;
  if (!isPageAddress(address) || port?.landingPage === undefined) {
    set({ read: { ...get().read, [address]: null } });
    return;
  }
  set({ read: { ...get().read, [address]: undefined } });
  const page = await port.landingPage(address).catch(() => null);
  set({ read: { ...get().read, [address]: page } });
}

/** Forget every page read: the next look reads it again (the tab was shown again). */
export function forgetPages(): void {
  set({ read: {} });
}

/** For tests and a fresh shop: no pages known, none read. */
export function resetPages(): void {
  set({ list: NONE, read: {} }, true);
}

/** The page read at an address: undefined while it is read (or not asked yet), null for none. */
export const pageRead = (s: PagesState, address: string | null): ServedPage | null | undefined => (address === null ? null : s.read[address]);
