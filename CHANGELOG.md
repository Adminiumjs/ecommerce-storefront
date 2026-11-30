# Changelog

## 0.2.10 (unreleased)

### Skin contract 1.1

- The `header` and `announcement` slots get `freeFrom`, an optional figure: the
  shop's free-shipping amount ("free from") on the shipping offer the basket is
  priced with before an address (the first service, to the zone of the shop's
  own state), as money in the shopper's language. It is null when that offer
  has no free-from amount or has zero.
- A skin draws it from the database instead of typed words, under `when`:
  `{ "t": "text", "when": "freeFrom", "text": "{w.freeShipping}{freeFrom}" }`.
  When the owner edits the offer, the line changes on the next visit.
- The change is additive: contract 1.0 is kept in `skin-contracts/1.0.json`,
  and every 1.0 skin still fits. A skin that reads `freeFrom` asks for
  contract 1.1 (`"of": { "app": "ecommerce-shop", "contract": "1.1" }`), and a
  shop that speaks 1.0 refuses it.
- Northline, the built-in look, is unchanged: its line above the header still
  shows only the owner's words, and the basket still shows its "add $X more"
  bar.
- Wide home sections: when a skin written for contract 1.1 or later draws
  `home.hero` or `home.story`, the section spans the whole page width, and the
  skin's CSS sets its own inner max width. A hero drawn first sits flush under
  the header, with no top gap. The home page is then marked
  `main#main[data-wide-home]`. Skins written for 1.0 (Fernlight among them)
  keep the inset they were drawn with, as do Northline and every other page.
  Where the kit falls back to Northline for a section, that section stays
  inset too.
