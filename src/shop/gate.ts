/**
 * The customer surface's gate: what the shop does when Adminium keeps it from
 * the visitor (plan 84, after Maker's plan 83 F4).
 *
 *   - closed (the owner switched the surface off, or its key was taken back):
 *     "this shop is closed", with the legal band. Nothing to do.
 *   - sign in (a surface for customers who sign in, or for those the shop
 *     invited): the shop's own sign-in, an e-mail and then the code (or the
 *     link) Adminium sends to it. Signed in, the shop is read again.
 *   - not invited (signed in, but the address is not on the surface's list):
 *     "ask the shop", with its address where it gives one, and a way to sign
 *     in with another address.
 *
 * A sign-in link (or its code) for another surface, used on this one, is
 * refused having spent nothing (`SURFACE_ELSEWHERE`) with that surface's
 * address: the shop goes there, to the same link.
 */
import { useShop } from "./store.ts";

/** The page's way to another customer surface's address: the browser's own navigation (a test stands in for it). */
export const leaving = {
  to: (url: string): void => window.location.assign(url),
};

/**
 * Go to another customer surface's address (`home`, as Adminium refused a sign-in link with it, having spent nothing),
 * with `path` after it (`c#<token>`, where the same link opens): true when the page is leaving. An address the shop
 * cannot read, or the very place the page already is, is stayed on. The address is Adminium's own answer, never one
 * typed or read from the page's address.
 */
export function leaveForHome(home: string | null | undefined, path = "", here: Pick<Location, "origin" | "pathname"> = window.location): boolean {
  if (typeof home !== "string" || home === "") return false;
  let url: URL;
  try {
    url = new URL(home);
  } catch {
    return false;
  }
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username !== "" || url.password !== "") return false;
  const base = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
  if (url.origin === here.origin && `${here.pathname}/`.startsWith(base)) return false;
  leaving.to(`${url.origin}${base}${path}`);
  return true;
}

/** Signed in with an address the shop has not invited: signed out, to sign in with another. */
export async function signOutOfGate(): Promise<void> {
  const after = useShop.getState().port?.after() ?? null;
  try {
    await after?.signOut();
  } catch {
    // the session ends on its own; this device forgets it either way
  }
  useShop.setState({ customer: null, gate: "sign-in" });
}
