/**
 * S1 Home: the hero, New this season, Featured, the categories with their
 * counts, and the shop's three promises as its owner typed them in Settings.
 * Each is a skin slot (`../skin/points.tsx`, drawn by Northline today); the
 * product page's promises below are the shop's own (a rules screen).
 * No code is ever printed here.
 */
import { PackageCheck, RotateCcw, Truck } from "lucide-react";

import { useWideHome } from "../skin/kit.tsx";
import { HomeSlots } from "../skin/points.tsx";
import { NONE, useShop } from "../store.ts";

const PROMISE_ICONS = [Truck, PackageCheck, RotateCcw];

/** The shop's promises on a product's page, each with its icon: the first is about shipping, the second packing, the third returns. The home page's tiles are the `home.benefits` slot. */
export function Promises({ variant }: { variant: "inline" | "list" }) {
  const promises = useShop((s) => s.base?.settings.promises ?? NONE);
  if (promises.length === 0) return null;
  const Tag = variant === "list" ? "ul" : "div";
  const Item = variant === "list" ? "li" : "span";
  return (
    <Tag className={variant === "list" ? "nl-promise-list" : "nl-promise-inline"}>
      {promises.map((p, i) => {
        const Icon = PROMISE_ICONS[i] ?? PackageCheck;
        return (
          <Item key={i} className="nl-promise-small">
            <Icon size={15} aria-hidden="true" />
            {p}
          </Item>
        );
      })}
    </Tag>
  );
}

export function HomeScreen() {
  // A skin for contract 1.1 or later draws its hero and story across the page (`shop.css`, `[data-wide-home]`).
  const wide = useWideHome();
  return (
    <main id="main" className="nl-page nl-fade" data-wide-home={wide ? "" : undefined}>
      <HomeSlots />
    </main>
  );
}
