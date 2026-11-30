/**
 * S1 Home: the hero, New this season, Featured, the categories with their
 * counts, and the shop's three promises as its owner typed them in Settings.
 * Each is a skin slot (`../skin/points.tsx`), drawn by Northline unless the
 * shop wears a skin of its own.
 * No code is ever printed here.
 */
import { useWideHome } from "../skin/kit.tsx";
import { HomeSlots } from "../skin/points.tsx";

export function HomeScreen() {
  // A skin for contract 1.1 or later draws its hero and story across the page (`shop.css`, `[data-wide-home]`).
  const wide = useWideHome();
  return (
    <main id="main" className="nl-page nl-fade" data-wide-home={wide ? "" : undefined}>
      <HomeSlots />
    </main>
  );
}
