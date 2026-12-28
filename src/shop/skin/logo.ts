/**
 * Whether a shop's name is written beside its logo. A wide logo carries the
 * name in its own lettering, so the name is then read and not shown twice; a
 * mark about as wide as it is high (an animal, a letter) says nothing by
 * itself, so the name stands beside it. Every built-in look asks here.
 */
import { useEffect, useState } from "react";

import type { Image as Picture } from "./props.ts";

/** Wider than this against its height, a logo is lettering. */
const WIDE = 1.5;

/** Whether a picture of this size is a mark rather than lettering. */
export const isMark = (width: number, height: number): boolean => width > 0 && height > 0 && width / height <= WIDE;

/** What each address turned out to be, so a header drawn again does not wait again. */
const known = new Map<string, boolean>();

/** True with no logo, or once the logo has loaded and is a mark. */
export function useNameBeside(logo: Picture): boolean {
  const url = logo?.url ?? null;
  const [, seen] = useState(0);
  useEffect(() => {
    if (url === null || known.has(url)) return;
    let here = true;
    const image = new Image();
    image.onload = () => {
      known.set(url, isMark(image.naturalWidth, image.naturalHeight));
      if (here) seen((n) => n + 1);
    };
    image.src = url;
    return () => {
      here = false;
    };
  }, [url]);
  return url === null || known.get(url) === true;
}
