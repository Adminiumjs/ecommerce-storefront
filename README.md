# Online Shop

An online shop and its desk, installed into [Adminium](https://adminium.dev). Shoppers
browse by size and colour, see what is in stock, pay on a secure page and follow their
order; the desk packs, ships and takes returns. Adminium decides every price, discount,
shipping charge, sales tax, total, order number, stock answer, date and status — the
pages only ask.

The demo is dressed as **Northline**, a fictional outdoor-gear shop in Portland, Oregon,
that sells shells, packs, boots and camp kit in 20 products and 83 size-and-colour
variants. Its clock stands at **Tuesday 18 August 2026, 11:40** — before the two o'clock
cut-off — and the shop ships Monday to Friday.

## What it needs

- Adminium **0.4.29** or later, on SQLite, Postgres or MySQL.
- Nothing else is required: browsing, ordering, paying, packing and shipping work on
  Adminium alone. Nine add-ons are offered at install, four of them ticked:
  - **Inventory** (1.0.65 or later, ticked) — counts each size and colour, holds what is ordered until it
    is packed, and tells shoppers "Only 3 left" and "Sold out". Without it every variant
    sells, and the desk marks one "Sold out" by hand.
  - **Offers & gift cards** (1.0.58 or later, ticked; best 1.0.62) — discount codes and gift cards at
    checkout, e-gift cards sold online, and customers' points. See "Customers' points" below.
  - **Invoices & Receipts** (ticked) — the customer's receipt, and packing slips for a
    day's orders printed as one job.
  - **Forms & surveys** (ticked) — reviews from customers who bought (published by the
    shop), and a confirmation e-mail for newsletter sign-ups.
  - **Shipping (DHL)** — the dispatch flow on the desk. **This release, DHL is a demo
    carrier:** it books nothing real, and a real shop types the carrier and the tracking
    number on the order.
  - **Barcode labels** — SKU labels for the stockroom.
  - **Live chat** and **Landing pages** — a chat window on the shop; landing pages for a
    season or a sale.
  - **Deliveries** (1.0.59 or later) — the shop's own vans: rounds for the office, a phone
    for the driver, a page for the customer. See "The shop's own van" below.

## Updating from 0.2.48

Needs Adminium 0.4.29 or later. Update Adminium first, then Inventory to **1.0.65** or later where you
use it, then the shop: 0.2.48 works with the newer Inventory. The update keeps every row, and works out
the receipt's new figures for the orders already there.

- **With an older Inventory the shop sells on, but nothing is held or counted,** so you could sell more
  than you have. The owner's desk says so on Today until Inventory is updated; what was sold meanwhile is
  counted then.
- **Points to check** are new in Adminium, in Studio beside the legal texts: where the law or the tax
  office may ask something of a shop like yours, what this one does, and whom to ask. Nothing is
  blocked while one is open.

## Updating to 0.2.46

Needs Adminium 0.4.17 or later, as 0.2.45 did: update Adminium first, then the shop, and Offers &
gift cards to **1.0.62** or later where you use it, in either order. The update keeps every row, and works
out the new columns for the orders and refunds already there.

- **With customers' points on, the owner opens the desk once after Offers is updated.** From then
  on an order brings points at the rate in force when it was made. Until then, and beside an older
  Offers, points work as in 0.2.45. Only the owner's desk carries the points program's rules now;
  where they are missing, the manager's desk says so on Today.
- **Managers and packers may write less than before** through Adminium's API: what the desk has a
  button for, and nothing else. The desk itself works as it did. An API key with one of the two
  roles that wrote more (a price list, a line on an order) needs a role of your own for it.
- **No more goes back than was paid.** A refund above what is left of its payment is refused,
  however it was paid. A payment that already has more given back than was paid keeps its refunds
  and takes no further one.
- **The update shows what is new to allow:** visitors' pages read one more column of the points
  program and send the rate they showed with an order.
- **Updating Offers to 1.0.62 asks you to allow one more read:** a customer sees the reason you type
  when you give or take points. The update waits for your yes. Reasons typed before it stay with your
  staff.

## Updating to 0.2.45

Needs Adminium 0.4.17 or later, as 0.2.44 did: update Adminium first, then the shop, then
Offers & gift cards where you use it. The update keeps every row. It adds the table
`points_rules` and three empty columns (`orders.points_on`, `orders.points_due`,
`payment_refunds.points_on`).

- **Customers' points** (below) are new, and off until you switch them on in Offers & gift
  cards 1.0.58 or later. With an older one nothing changes: codes and gift cards work as before.
- **The update shows what is new to allow:** visitors' pages read the points program; the shop's
  roles keep it; and the owner and the manager read Offers' members and levels.
- **Open the desk once after you switch points on.** Until then the shop's pages know nothing of
  them, and an order placed before then brings none.

With Deliveries installed, 1.0.59 or later goes first, as for 0.2.44.

## Updating to 0.2.44

Needs Adminium 0.4.17 or later, as 0.2.43 did. The update keeps every row and adds one column
to Customers. It asks you to allow one thing: visitors "could also delete more of what is kept
about them", which is what "Delete my details" now does. Allow it, or keep 0.2.43.

**With Deliveries installed, update Deliveries first** (1.0.59 or later), then the shop.
Beside an older Deliveries, connected or switched off, the "Update" button of the shop stays
grey and nothing changes: 0.2.43 goes on. Instead of going to Deliveries you can tick it in the
shop's update window, press "Download it", leave "Update it too" ticked, and update both at once.
Without Deliveries there is nothing to do first.

Somebody who had their details removed while 0.2.43 ran is still named on their stop: the desk
goes on asking you to remove them there.

## Updating to 0.2.43

Update Adminium first (**0.4.17** or later), then the shop. The update keeps every row, and
orders that wait, are packed or are shipped go on as they were. It asks you to allow what
the new version shows on the shop's public page: whether an order goes with the shop's own
van, its day, and how far it is. Allow it, or keep 0.2.42. A shop that does not install
Deliveries sees no difference; one that wants its own van installs the add-on (1.0.58 or
later) and marks a shipping service "Our own van".

## Updating to 0.2.42

Update Adminium first (0.4.0-rc.8 or later, as for 0.2.41), then the shop. The update
keeps every row and asks for one permission: the shop's own roles may read Inventory's
stock, so that the desk can show them the stock figures. Orders that wait with nothing
left to pay are moved to Paid within minutes. Afterwards, open Orders and pick "Back on
the gift card" under "Paid": orders cancelled earlier although a gift card had paid them
are listed there, and their customers deserve a word.

## Updating to 0.2.41

Update Adminium first (0.4.0-rc.8 or later, as for 0.2.40), then the shop. The update
changes no table and keeps every row. 0.2.41 is the first version licensed under MIT
(earlier versions stay AGPL-3.0).

## Updating to 0.2.40

Update Adminium first (0.4.0-rc.8 or later), then the shop. The update keeps every row, and
it asks you to allow one thing in the dashboard: the shop's settings read shows how new
reviews go out (`reviews_publish`), so the review page can say what happens to a review.
What it changes:

- **New reviews are still checked first.** The update adds the setting at "Check each
  one first", as before. The desk's Reviews screen says once that reviews can now go on
  the shop at once, and offers it ("Publish at once, hold flagged ones"); Settings ›
  Reviews has all three ways. A change applies to reviews sent after it.
- **A new install checks each review first too.** The shop's settings row is the
  owner's own (its name, address and e-mail), so the app writes none for you, and the
  setting starts at its default.
- **Every review you already have** stays as it was, published or waiting, with its
  product's stars.

If Forms & surveys was already on this server for another app, press Connect on this
app's page (Studio › Apps › Online Shop).

## What it does

**For shoppers** (the app's customer side): the home page, the shop with filters by
category, colour, size, price and "in stock only", search and sort; a product's page with
its colours and sizes (a combination that is not made says so), its stock and its own
price; the basket and the checkout (US addresses in the 50 states and DC, each delivery
service priced for the state, sales tax for the state); paying on Adminium's pay page, or
by bank transfer while the shop takes no payments online; the order's own page by its
private link, with cancel while it is not packed; signing in by a code e-mailed to the
customer, their orders and returns; sending something back within 30 days; a review of
what they bought; e-gift cards; "Tell me when it's back" on a sold-out size; the help
pages, the newsletter box with its consent tick, never ticked for the shopper.

**For the shop** (the app's staff side, the desk): Today, Orders, one order with the
payment panel, Packing (a pick list by SKU, packing slips, packed and shipped), Returns,
Products with their variants grid and stock, Reviews, Customers and Settings. Two roles:
**owner** (everything, refunds, recording a bank transfer) and **packer** (packing,
shipping and receiving returns; never money, never a customer's e-mail address).

**Its looks**: five built-in skins (Outfitter, the shop's own; Soft, Editorial and
Poster, shared by every Adminium shop app; Field Kit), or a skin package installed in
Adminium. On the desk's **Skin** pane the owner sets colours, faces, corners, a tagline,
pictures, the home page's sections, the announcement and the footer's lines over the
skin, with a preview before it goes live. Live landing pages open inside the shop at
`/pages/<address>`.

**In Adminium's console** (the Online shop section): the Overview, every record, and the
shop's price lists: shipping services and prices, states with their sales tax, closures,
size guides and gift card amounts.

## Customers' points

With **Offers & gift cards** (1.0.58 or later) in use and its points switched on, customers
collect points with their orders and swap them for the rewards you set there. One program holds
for every app that gives points: a customer who also collects at the till of Point of Sale, under
the same e-mail address, is one member with one balance. Without the add-on, or with its points
off, nothing of this shows anywhere.

- **Nobody becomes a member without saying yes.** A customer signs in and presses Join on their
  account, beside the terms you wrote in Offers (without terms there, nobody can join). An
  account or an order alone joins nobody.
- **An order brings points once it has shipped, or was handed over in the shop**, at the rate in
  force when it was made, for what its goods came to after reductions, without shipping and tax.
  With Offers 1.0.62 or later, changing the rate there changes nothing for orders already made. With the shop's own van
  that is when the driver sets off for the door. The basket and the checkout tell a member how
  many. An order for gift cards brings none; nor does one from before the update, or from before
  points were switched on.
- **A refund takes back what its goods brought**, and a second one only what it adds. Shipping
  given back with a return takes none (Offers 1.0.62 or later; an older one takes its share). A refund the payment service never sent puts them back.
- **The customer's account** shows the balance, what it is good for, when points end, and every
  point there was. A swap makes a reward that is theirs alone: used on an order at checkout, or
  undone until then. A cancelled order gives it back. They can leave at any time; their name and
  e-mail address then go from the program.
- **The owner and the manager see** a customer's points beside their order, and change none:
  giving or taking points by hand is done in Offers. The packer sees none.
- **One thing keeps the shop up to date:** the owner's desk. While it is open, it carries the
  rate, the terms and whether points are on from Offers to the shop, as it opens, when they come
  back to its window, and every ten minutes. The owner opens the desk once after switching points
  on or off, or changing the terms. Nobody else's desk does it; the manager's says on Today
  when it is due.
- **With the add-on switched off** (not removed), orders with nothing of Offers are taken, sent
  and refunded as ever; a code, a gift card or a reward is refused, with words that say so.
  Switched on again, everybody has the points they had; orders sent in between bring none.

## The shop's own van

With **Deliveries** installed and connected, a shipping service marked **Our own van** (in the
console, Shipping services) is offered at the checkout with its price per zone. The days the
van drives are the app's setting "Our own van's days", Monday to Friday unless you say
otherwise.

- **Packed, the order goes to the office of Deliveries**, with its address and what to hand
  over. The buyer's own words on a piece are left out: they may be a child's name. No label
  is printed and no number typed.
- **Moved back to Paid, or cancelled, it comes back.** Until the driver has heard of it, it
  may still be handed over; the desk says so, and shows it if it happened.
- **A corrected address reaches the driver**, by the owner or the manager, until the driver
  has set off for the door; and again after a failed try.
- **Handed over only in part**, the order says how much ("3 of 6"), its customer reads that
  the shop will be in touch, and Today reminds the desk until money went back or a month
  has passed.
- **The order turns to Shipped by itself** when the driver sets off for the door, or when it
  was handed over or could not be. The shop's own "shipped" e-mail stays unsent for these
  orders, because Deliveries writes to the customer.
- **A delivery that failed decides nothing.** The desk says what happened and whether the van
  comes again; the shop sends it again or gives the money back.
- **Deliveries switched off or removed**, the service is not offered, and an order that is
  under way can be shipped by hand like any other. Its address can still be corrected as long
  as Deliveries has no stop of it; otherwise once Deliveries is back.
- **Someone who has their details removed**, by themselves on the shop's page or by staff on
  Adminium's privacy page, is removed from their stops in Deliveries too: name, address,
  telephone, e-mail, who took the parcel, the photo of the door. That there was a stop, its
  number and how it ended stay, and so does the order, as tax law asks. A stop still to drive
  names nobody any more: the desk says so, and the address is on the order. An order packed
  after the removal is a new stop with the order's address; the desk reminds the owner to
  remove it there once it is delivered.

A shop without Deliveries sees none of this.

## The rules Adminium keeps

- An order's lines copy each variant's price, SKU and names when it is placed; a code's
  reduction is Offers & gift cards' answer; shipping is the service's price for the zone,
  nothing from its "free from" figure up; sales tax is the state's rate on the goods after
  reductions, worked out once for the order, never on shipping.
- Order numbers run without gaps from the settings' prefix and first number (`NL-1067`).
- An order paid online waits 30 minutes for its payment, its stock held, then cancels
  itself; a bank-transfer order waits five shipping days. A paid order keeps its stock for
  45 days from placing, until it is packed.
- A paid order ships the same day if it was paid before two o'clock on a shipping day, else
  the next; its arrival window counts the service's shipping days from then, skipping the
  shop's closures.
- A return takes back no more pieces than were bought less what other returns hold; its
  refund is what the customer paid for those pieces, their share of reductions and tax
  included, never the shipping unless the shop says the piece was faulty.

## This app's words

Every word the shop and the desk show is in `translations/`, the folder Adminium reads
from 0.3.99 (format `adminium-translations/1`), in eight languages: English (US), German,
French, Danish, Czech, Arabic (Egypt) and Chinese (Simplified and Traditional). On a
server, the people who run it can change any of these words, add a language of their own,
and switch one off; the app reads what they wrote over its own words, offers the server's
languages in the shop's footer and in the desk's preferences, and shows English for a word
nobody wrote in a language. Update Adminium first: an older one never names a change, and
the app's own words stand.

- **The parts.** A word only the desk shows is in `translations/staff/`, one only the shop
  shows in `customer/`, and one both show in `shared/` (the sidebar's words among them).
  `manifest/` holds the dashboard's labels for this app, keyed by their English. Each key is
  in one part only.
- **A new word.** Add its key and English to the English file of the part where its screen
  is, and its words to each other language's file of that part. `npm run words` moves a key
  to `shared` once both sides show it; `npm run words -- --check` says whether the folder is
  in order, and the tests run it. A language that lacks a word is listed as partial in
  `translations/index.json` and shows the English for it.
- **Changing a word.** Edit it in its language's file and run `npm test`. The build writes
  `manifest.json`'s labels from `translations/manifest` (`npm run manifest`), and a test
  fails when the two differ.
- **Plurals.** A word that counts is written `{count} item|{count} items`: one form for each
  of the language's plural categories as `Intl` names them, in the order zero, one, two,
  few, many, other. English, German and Danish take two forms, French three, Czech four,
  Arabic six and Chinese one.
- **Locked words.** The sentences beside the box a customer ticks for news e-mails (at the
  checkout, in the Landing pages' box and in their own account) and the lines under them
  are listed in `locked` in `translations/index.json`: Adminium's consent log keeps the
  tick's wording with each yes, so no server may change them in the eight languages the app
  ships.
- **The legal words** are the legal kit's, not in the folder: the order button, "Cancel a
  contract" and its confirm, the checkout's fixed lines, the legal guarantee, the model
  withdrawal form and the line that a piece made to the buyer's words cannot be withdrawn
  from (`src/i18n/kit-lines.ts`). They are locked in the kit's eight languages. In a
  language the server added they read the words written there for the kit, else the
  English; "How your contract is made" reads English there.
- **These stay where they are:** the e-mails' words (`src/manifest/emails*.ts`, written into
  `manifest.json` with the templates), and the shipping add-ons' own words
  (`src/add-ons/vendor/shipping-dhl` and `shipping-kit`, copied from the add-ons and kept
  in step by `scripts/sync-add-ons.sh`).

## Building it

```bash
npm ci
npm test               # the unit suite
npm run words          # put translations/ in order (`-- --check` to only check)
npm run manifest       # write manifest.json from src/manifest/ and translations/manifest
npm run sample         # write the sample files from src/sample/
npm run build:surface  # both hosted sides
npm run contract       # the contracts, against a built Adminium (see src/contract/)
```

## License

[MIT](LICENSE) © 2026. An example app for Adminium. The sample's catalogue, people, orders and
the shop itself are made up.
