# Declared diffs: what plan 83's OS-A1 moved on purpose

OS-A1 put Northline on the shared token set and cut its chrome into slots. The
slots, the hosts, the per-instance browser keys and the announcement (off by
default) moved **nothing**: the full visual run matched every baseline after
each of them. Two steps move pixels on purpose, and only these:

1. **The sheets onto tokens** (`refactor(shop): read radius, type and faces from tokens`).
2. **The legal band** (`feat(shop): add the legal band after the footer`).

The baselines under `__screenshots__/linux/` were made again for these two steps
only, in the Playwright image (`mcr.microsoft.com/playwright:v1.62.1-noble`).
A state not listed as moved must still match.

## 1. The sheets onto tokens

Every `border-radius`, `font-size`, `font-weight` and `font-family` in the
customer sheets now reads a token (`src/styles/sheets.test.ts` holds it). The
weights and faces were already on the scale (500/600/700/800; Manrope and
JetBrains Mono): **they moved nothing**. Sizes and radii merged onto a
10-step and a 4-step scale, each by at most 2px:

| What | Before | After | Where it shows |
|---|---|---|---|
| Half-pixel sizes, rounded up | 10.5, 11.5, 12.5, 13.5, 14.5 px | 11, 12, 13, 14, 15 px | everywhere: nav, buttons, labels, crumbs, footer links, card names, prose (82 declarations) |
| Titles | 16, 16.5 px | 17 px | drawer, sheet, dialog and checkout panel titles, `.nl-h4`, the refusal's title |
| The brand's name, two headings | 18 px | 17 px | the header's shop name (every screen), the checkout's and the help pages' second headings |
| Three odd sizes | 15.5 px; 22 px; 34 px | 15; 20; 32 px | the checkout's pay line; the stars given to an order; the rating's average |
| Fluid headings, ends moved | h2 19–23, h3 18–21, product name 26–36, big price 24–30, checkout 19–24, pages 22–26 px | 20–24, 17–20, 24–36, 24–32, 20–24, 24 px | section headings, a product's page, the checkout, gift cards and help |
| Radii, chip | 7, 8, 10 px | 9 px | nav items, chips, menu rows, the footer's mark, the remove button |
| Radii, control | 11, 13, 14 px | 12 px | buttons, fields, the search, sizes, the quantity box, notices, panels inside pages |
| Radii, card | 16, 20 px | 18 px | product cards, promises, reviews, lines on the basket page, dialogs, the filter sheet's top |
| Radii already a pill or a bar | 2, 6, 20, 22 px on boxes no taller than twice the radius | `--radius-pill` | none: a radius over half the box's height is drawn as half the height, so pills and bars draw the same |
| The skeleton's line | 5 px | pill (6 px) | never screenshotted (the run waits for no skeleton) |

Unchanged on purpose: 12, 18 and 9 px radii (the scale's own steps), 50% circles,
the large surfaces (22 px: hero, a product's main picture, the code and paying
cards, the balance form, now `calc(var(--radius-card) + 4px)`), the 404's
display figures (56 px and 56–88 px, now offsets from `--text-4xl`).

**Colours, below the screenshot threshold** (no baseline moved for these alone):
- light `--pos`, `--warn`, `--danger` are 3% darker (`#0b7956`, `#a45500`,
  `#c8263a`): the kit's derived chip (the tone at 12% over `--surface`) read
  4.34 to 4.37:1, under AA (`src/styles/tokens.test.ts`);
- every shadow is now `--shadow-color` mixed to the alpha it had: the overlays'
  shadows (dialog, drawer, toast, a card's hover) were navy-black at .28 to .4,
  now the shadow colour at the same alphas (in dark, black).

**States moved:** every full-page state (each one shows the header's name and
the footer's links), and every overlay whose viewport shows changed text or a
changed radius. On the Mac's own run the only states that still matched were the
menu sheet (3), the sign-in sheet (3), the size guide at 1280 (2) and the
paying state at 1280 (2): 166 of 176 moved.

## 2. The legal band (N8)

A band after the footer (on the checkout, after the page, as it has no footer):
`--surface-2`, a 1px `--border` top, the links Privacy and Terms in
`--text-xs`, 32px tall rows. It is the shop's own, outside every slot, marked
`data-kit-band`.

**States moved:** every full-page state (the band is at the foot of every
page), and every overlay whose viewport reaches the page's foot.

## The Linux baselines made again (both steps together)

Made in the PC's Playwright image (`offload-runner:pw1.62.1`, on
`mcr.microsoft.com/playwright:v1.62.1-noble`) with `--update-snapshots=changed`,
then the whole run again against them: 176 passed, axe included.

- **Moved, 166 of 176:** every state but the ten below.
- **Unchanged, 10:** the menu sheet (light 390 en, dark 390 en, light 390 ar),
  the sign-in sheet at 1280 (light, dark), the size guide at 1280 (light, dark)
  and in Arabic (light 390), the paying state at 1280 (light, dark): viewport
  overlays whose visible text sizes and radii were already on the scale.

## 3. The legal duties (plan 83, OS-L, branch `p83/legal`)

OS-L adds the shop's legal parts. Northline is a US shop, so its EU parts are
**off** in the demo the run drives: no "Cancel a contract" in the band, no
legal-guarantee box, no withdrawal link above the order button. What moves:

| What | Where it shows | States moved |
|---|---|---|
| **The band's links**: Legal notice, Terms, Privacy, Shipping & returns (was Privacy, Terms) | the foot of every page | every full-page state |
| **The checkout's start lines** (P4 D): "Where we deliver" and "How you can pay", in a `--surface-2` box above the steps | the checkout before the pay step | `checkout-contact`, `checkout`, and `sign-in-sheet` (drawn over the checkout) |
| **The refusal dialog's order button** says only "Order and pay" (was "Order at $227.00" / "Place the order") | the price and sold-out refusals | `refusal-price`, `refusal-sold-out` |
| **The help pages' side nav** gains "Legal notice" (and "Withdrawal" while the EU parts are on) | the help and text pages | `help-shipping`, `help-sizes`, `help-contact`, `about`, `privacy`, `terms` (already full-page, listed for the reason) |

**Expected unchanged:** the overlays whose viewport shows neither the page's
foot nor the checkout's top: `basket-drawer`, `menu-sheet`, `filter-sheet`,
`size-guide`.

**New states, no baseline yet (15):** `legal-notice`, `withdrawal` (the shop's
text, empty here, then the EU model withdrawal form) and `withdraw` (step 1 of
"Cancel a contract"), each in the five reduced looks. Their Linux baselines are
made at the merge on the offload PC, with the moved states above; not here.

The pay step's own button ("Order and pay") and the block above it (the main
points, the links; the guarantee box with EU on) are not a state of this run:
the jsdom suites (`src/shop/legal.test.tsx`, `src/shop/legal.a11y.test.tsx`)
hold them, EU on and off, in English and Arabic.

## 4. The Linux baselines made again at the merge (skins, EU checkout and legal duties together)

Made in the PC's Playwright image (`offload-runner:pw1.62.1`) with `--update-snapshots=changed`, then the whole
run again against them: **191 passed**, axe included. 54 baselines moved (those whose change passed the diff
threshold: the band's new links, the checkout's start lines, the refusal dialog's button), and the 15 new states
(`legal-notice`, `withdrawal`, `withdraw`, five looks each) got their first. The EU checkout moved nothing in the
US-shaped demo.

## 0.2.10: the footer's theme buttons

The footer's theme menu became three buttons (System, Light, Dark, each with its
icon); its heading is for screen readers only. That row is 4 px taller, so every
screen with the footer grew by 4 px at 1280 and in Arabic at 390, and by 44 px in
English at 390, where the buttons take a line of their own. Nothing above the
footer moved.

The help pages' side nav shows "Legal notice" (OS-L, `8fded4e`). It came after
these baselines and stayed under the 0.2 % tolerance; the new baselines carry it.
Remade in `mcr.microsoft.com/playwright:v1.62.1-noble`.

## 0.2.13: menus, the price range and the newsletter words

Every drop-down draws its own arrow set in from the edge (the footer's language
menu, the contact form's topic, the sort menu). The price filter has two handles
and says its range in the text's face. The newsletter box offers new items ("Never
miss a new item in the shop", "Tell me about new items"): one line shorter, so
phone screens are 1 px shorter. Size chips centre their words (no visible move in
the demo). Remade in `mcr.microsoft.com/playwright:v1.62.1-noble`.

## 0.2.15–0.2.17: the buyer's words and the newsletter box

The newsletter box no longer says that a code is e-mailed first (0.2.17 takes a
yes with no sign-in code), so the footer is one line shorter on every screen
that shows it. A product that takes the buyer's words shows its field above the
basket button. 130 baselines moved; nothing above the footer moved elsewhere.
Remade in `mcr.microsoft.com/playwright:v1.62.1-noble` with
`--update-snapshots=changed`, then the whole run again against them: 191 passed.

## Plan 91: review requests and the shared reviews module

Two states are new and two moved; nothing else moved (the full run matched every other baseline).

- **New: `reviews`** (`/reviews`, every published review), in both themes at 390 and 1280, in English and Arabic
  (RTL): the shared module's full page, with its average, star bars, filters, ten a page and its pager.
- **New: `review-link`** (`/review#…`, the page a review e-mail opens), the form with four stars chosen, in both
  themes at 390 and 1280 in English, and in Arabic at 390 in both themes. The demo's stand-in link reviews Priya's
  shipped NL-1053.
- **Moved: `product`** (8 looks): the product page's reviews block is the module's now (`#reviews` kept). Its
  average and star bars sit beside the newest three, with the line on how reviews are checked and "See all".
- **Moved: `privacy`** (5 looks): the example privacy text gains its paragraph on review e-mails (LEG-13).

Remade in `mcr.microsoft.com/playwright:v1.62.1-noble` with `--update-snapshots` for those four states only, then
the whole run again against them.

## Plan 91 review: the checkout box, the desk's Reviews and its Settings card

Three states are new and four moved.

- **New: `checkout-reviews`** (5 looks): the checkout with review asking on (the demo card's "Ask customers for
  a review"), so the "Don't send me a review request after my order" box shows.
- **New: `desk-reviews`** (5 looks): the desk's Reviews screen with the demo's reviews, their Publish and Hide.
- **New: `desk-settings-reviews`** (5 looks): the desk's Settings scrolled to its Reviews card, both switches.
- **Moved: `review-link`** (6 looks): the form sits in the shop's page gutters at every width, and its stars are
  the shop's amber rating colour, not the accent.
- **Moved: `reviews`** and **`product`** (8 looks each): the stars are amber, as the shop's own rating is.

The desk's buttons now take their own class's colour, weight and size (its field reset used to outweigh them, so
a primary button had dark words on indigo), and a customer's own text on the Reviews screen keeps its own
direction on an Arabic desk. Of the earlier states only `skin-pane` (3 looks, the desk's Skin screen) moved with
it: Preview and "Make it live" are bold, and "Make it live" has white words.

Remade in `mcr.microsoft.com/playwright:v1.62.1-noble` with `--update-snapshots=all` for those seven states only
(the star colour stays under the 0.2 % tolerance, so `changed` keeps the old ones), then the whole run again.

## 0.2.40: how new reviews go out, why one waits, and Delete

One state is new and four moved; nothing else moved (the full run matched every other baseline).

- **New: `desk-review-delete`** (5 looks): Delete's sheet over the Reviews screen, its five fixed reasons, "This
  can't be undone" and its two buttons. Its first run found the danger button's white words on the dark theme's light
  red (axe `color-contrast`): the button's words now take the page's own ground (`src/desk/desk.css`).
- **Moved: `desk-reviews`** (5 looks): the one-time note that reviews can go on the shop at once, with its two
  answers, and Delete beside each review (the demo's person is the owner).
- **Moved: `desk-settings-reviews`** (5 looks): the Reviews card's "New reviews" choice, its three ways with what
  each does, and "A change applies to reviews sent after it."
- **Moved: `review-link`** (6 looks): the shared module's step 2. The "Sent as" line shows only where a review stays
  private, the fields' borders take the control border, and the form keeps its own gutters.
- **Moved: `reviews`** (8 looks): the count shows once (in the summary), not again above the list.

Remade in the PC's Playwright image (`@playwright/test` 1.62.1) with `--update-snapshots=changed`: 380 passed.

## 0.2.45: customers' points

Two states are new and one moved; nothing else moved (the full run matched every other baseline).

- **Moved: `account`** (5 looks): the demo's shop has a points program and Priya is a member, so her account opens
  with her points: the balance, what it is good for, when they end.
- **New: `account-reward`** (5 looks): a reward swapped for there, in hand, with its Undo.
- **New: `checkout-reward`** (5 looks): that reward on an order, its line in the summary, and what the order brings.

Made by the `visual` workflow itself, in its Playwright image.

## The looks redrawn (0.2.47)

Every baseline was made again: the five looks are new drawings, on new tokens, and the desk's own
tokens moved to `src/desk/tokens.css` with their old values. The skins' states, and Outfitter's `home`,
`product`, `order`, `order-return` and `theme-home`, are shot with the sample's photographs (`seeds/photos`); Outfitter's
other states open with `photos=0`, which shows the shop before its owner added a picture and keeps
the files small. `still()` now waits for every picture on the page.
