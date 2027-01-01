# Changelog

## 0.2.49 (January 2027)

Needs Adminium **0.4.29 or later**, and Inventory **1.0.65** or later where you use it.

- **Points to check.** Adminium lists, in Studio beside your legal texts, 24 matters where the law or
  the tax office may ask something of a shop: what the shop does, why it can matter, and what we
  chose. Each says whether to ask a lawyer or a tax adviser, and for which countries it is. In eight
  languages.
- **The EU's own notice on the legal guarantee.** Since 27 September 2026 a shop that sells goods to
  consumers in the EU has to show it. While the EU parts are on, one press opens it, unchanged and in
  colour: from every page, from a product's page and above the order button. It is in the shopper's
  language, or in English where the EU has none, and the confirmation e-mail has the link to it.
- **A receipt says the VAT.** In a shop whose prices include VAT, the receipt now shows the VAT, its
  rate and the amounts before it. Until now it named none.
- **A receipt only for a paid order.** Adminium itself now refuses a customer a receipt for an order
  that still waits for its money.
- **The legal right to cancel stands beside your returns.** While the EU parts are on, the returns
  help and the return form also name the 14 days from the arrival, and that the standard shipping of
  a whole order is paid back.
- **The owner can type in an order that waits for a bank transfer** on Adminium's page Orders. It gets
  your days to pay and the details to pay to. The two fields say what to choose. An order typed in there
  has to say how it is paid, cash or bank transfer: with nothing chosen it used to stand as paid online,
  with only minutes to pay. An API key with the owner's role has to send it too.
- **The e-mail with the bank details goes only for an order that holds something.** One saved before its
  pieces asked the customer for the delivery alone. Add the pieces before you save.
- **An order paid in cash that nobody paid sends one e-mail when it ends, not two,** and no longer one
  about a bank transfer.
- **A stock movement names its order**, or the returned piece. With an Inventory older than 1.0.65
  the shop sells on, and the owner's desk says that nothing is counted until it is updated.
- The Danish and the Czech e-mail line about pieces made with the buyer's words had changed places.

## 0.2.48 (December 2026)

Needs Adminium **0.4.17 or later**, as 0.2.47 did. It updates an install on 0.2.47 in place and
keeps every row, every setting and the look the shop wears.

- **A customer gets their receipt.** "Receipt" on a paid order now saves it as a PDF, in the
  customer's language: right after the order, from the link in the e-mail, and in the account. It is
  there on every paid order while Invoices & Receipts is on, and it stays one document however often
  it is opened.
- **What was broken:** the button showed only once somebody at the shop had drawn the receipt, and
  its download then failed, for guests and signed-in customers alike. We ran 0.2.46 and 0.2.47 and
  saw it in both; the code reads the same back to 0.2.0. The receipts the shop's own team opens were
  not affected.
- **Still open:** the shop's pages offer a receipt only once an order is paid, but Adminium itself
  does not check that yet, so a customer could get one for their own unpaid order; it then lacks the
  lines that confirm money received.

## 0.2.47 (December 2026)

Needs Adminium **0.4.17 or later**, as 0.2.46 did. It updates an install on 0.2.46 in place and
keeps every row, every setting and the look the shop wears.

- **The five looks are redrawn.** Outfitter is white and ink, with the photograph across the whole
  page. Soft is warm and rounded, with a quiet colour under each product. Editorial is set like a
  magazine. Poster is one yellow block and very large letters. Field Kit is a technical catalogue
  in cells and price lists. Each keeps its name, its place in Settings and your own accent, page
  colour, faces, sections and texts.
- **A mark and a lettered logo are told apart.** A logo about as wide as it is high gets the shop's
  name beside it; a wide one carries the name already, so it stands alone. In every look.
- **The sample has real pictures:** each product in every colour it is sold in, the categories,
  the home page, the shop's story, a logo and a browser tab icon. Made for this sample: no real
  person, place or brand is in them.
- **An order shows what was bought.** Its page and "Send something back" carry each piece's photo, in
  the colour it was bought in; the boxes on the return page are small again.
- **The order button** has the shop's new 4px corner (skin contract 1.8). A skin made for 1.7 or
  earlier fits as it is.
- The staff desk looks as it did.

## 0.2.46 (December 2026)

Needs Adminium **0.4.17 or later**, as 0.2.45 did. Update the shop and Offers & gift cards in either
order; what is new about points needs Offers **1.0.62**. It updates an install on 0.2.45 in place and
keeps every row.

- **An order keeps the points it promised.** It brings points at the rate in force when it was
  made. A rate changed while a parcel waits changes nothing of it.
- **A refund takes back the points of the goods, not of the shipping.** Give back everything, and
  all of the order's points go; give back shipping with a return, and none go for that.
- **No more goes back than was paid.** Adminium refuses a refund above what is left of its payment,
  whether it was paid online, by bank transfer, in cash or with a gift card, and also when several
  people give it back at the same moment.
- **Cash given back is called cash.** Money for a sale paid in cash goes back "In cash" instead of
  "By bank transfer".
- **The roles are narrower.** Managers and packers write what the desk has a button for, and
  nothing else, through the API too. Nothing is added to an order once it is paid, and a returned
  piece is received only after its return is approved.
- **Only the owner's desk carries the points program's rules** to the shop. The manager's
  desk says on Today when that is due.
- **The customer's points page says more:** where each point came from when it was not here, and
  before leaving, what they lose, what they still owe and how long their address is kept.

## 0.2.45 (December 2026)

Needs Adminium **0.4.17 or later**, as 0.2.44 did: update Adminium first, then the shop, then
Offers & gift cards. It updates an install on 0.2.44 in place and keeps every row; orders on
their way go on as they were.

- **Customers collect points.** With Offers & gift cards 1.0.58 or later and its points switched
  on, a customer joins on their account with a press of their own, an order brings points once it
  has shipped or was handed over, and a refund takes back its part. Their account shows what they
  have, what it is good for and when it ends; they swap points for a reward, undo it, and leave.
  At checkout a reward goes on the order with one press. Gift card orders bring no points.
- **One program with your other apps.** A customer who collects at the till of Point of Sale
  under the same e-mail address is one member with one balance.
- **The owner and the manager see a customer's points** beside their order.
- **An order waits for the price with what was just added.** Somebody who typed a code, a gift
  card or a reward and pressed the order button at once could send the order without it. The button now
  waits for the new price.
- **A page left open during an update** says so and offers "Load again", instead of going blank.
- **Without Offers & gift cards nothing changes.**
- **The update shows what is new to allow:** visitors' pages read the points program, the shop's
  roles keep it, and the owner and the manager read Offers' members and levels. Open the desk
  once after you switch points on.

## 0.2.44 (December 2026)

Needs Adminium **0.4.17 or later**, as 0.2.43 did. It updates an install on 0.2.43 in place,
keeps every row, and adds one column to Customers.

**With Deliveries installed, update Deliveries first** (1.0.59 or later), then the shop. Beside
an older Deliveries, connected or switched off, the shop's "Update" button stays grey and nothing
changes. Or tick Deliveries in the shop's update window, press "Download it", and update both at
once.

**The update asks you to allow one thing:** visitors "could also delete more of what is kept
about them". That is "Delete my details", below. Allow it, or keep 0.2.43.

- **Someone who has their details removed is removed from Deliveries too**, whether they do it
  themselves on the shop's page or staff do it on Adminium's privacy page: name, address,
  telephone, e-mail, who took the parcel and the photo of the door. The stop, its number and how
  it ended stay, and so does the order, as tax law asks. Orders made with 0.2.43 are included.
- **The desk's reminder to remove them by hand is gone** where it is no longer needed. It stays
  for people removed while 0.2.43 ran, who are still named on their stop, and for an order
  packed after the removal, whose stop has the order's address. For a stop still to drive, the desk now says that
  it names nobody any more and that the address is on the order; it can't be written back onto
  the stop.
- **"Delete my details"** on the shop's page also empties the address of their newsletter
  sign-up, as a removal by staff did.

## 0.2.43 (December 2026)

Needs Adminium **0.4.17 or later** (0.2.42 needed 0.4.0-rc.8). Update Adminium first,
then the shop. It updates an install on 0.2.42 in place and keeps every row; orders on
their way go on as they were.

**The update asks you to allow** what the shop's public page newly shows: whether an order
goes with the shop's own van, its day, and how far it is. Allow it, or keep 0.2.42.

What is new:

- **The shop's own van**, with the add-on Deliveries (1.0.58 or later), offered at install
  and not ticked. Mark a shipping service "Our own van", and it is offered at the checkout
  with its price per zone. A packed order goes to the office of Deliveries, comes back when
  it is unpacked or cancelled, and follows a corrected address. The order learns by itself
  that the driver set off, that it was handed over (at the door, to a neighbour, left at the
  address, or only a part of it) or that it was not delivered. The desk shows it on the
  order, in Packing and on Today; the customer sees it on the order's own page. Only one
  "on its way" e-mail is sent. A shop without Deliveries works as before.
- **The address of a van order can be corrected on the desk** until the driver has set off.
- **Someone who has their details removed in the shop** is still named in Deliveries. The desk
  reminds you, on the order and on Today, to remove them there as well.
- **With Offers & gift cards switched off** for the shop, orders go on: from Adminium 0.4.17 an
  order with no code and no gift card is sold as before. The basket and the checkout say that
  codes or gift cards can't be used, or bought, right now, instead of that they don't know
  them; the desk says which part waits for an add-on that is switched off.
- **The paid e-mail's preview line** says the day the order ships, and no longer the days it
  arrives: they are in the e-mail, by parcel or with the van.

## 0.2.42 (December 2026)

Needs Adminium **0.4.0-rc.8 or later**, as 0.2.41 did. It updates an install on
0.2.41 in place and keeps every row.

**The update asks for one permission:** the shop's own roles (Owner, Manager,
Packer) may read Inventory's stock. Without it the desk cannot show them the
stock figures. Allow it, or keep 0.2.41.

What was wrong, and is mended:

- **Stock figures for staff.** Since 0.2.0, staff who sign in with the shop's
  own roles saw "Inventory isn't answering" where the stock figures belong; an
  administrator of the whole Adminium saw them. Once the permission is allowed,
  the figures are there.
- **An order with nothing left to pay is paid at once.** Since 0.2.0, in shops
  with Offers & gift cards, an order that a gift card, points, a voucher or a
  code paid in full was not marked as paid: by bank transfer its customer was
  mailed to send the whole sum and the order was cancelled on the last day, and
  online the shop said "We can't take the payment right now." and cancelled it
  after half an hour. Such an order is now paid the moment it is placed, with
  the right e-mail. Orders that wait when you update are moved to Paid within
  minutes.
- **An order paid in part asks for the rest.** The bank-transfer e-mail, its
  reminder and the last day to pay are about what is left. When such an order
  is cancelled, its page and its e-mail say what goes back.
- **A gift card's code can be pasted as its e-mail prints it**, with the `GC-`
  in front. The shop took only the 12 characters after it.

**Look once for orders cancelled earlier:** Orders' "Paid" filter has a new
choice, **Back on the gift card**. It lists the cancelled orders a gift card
had paid. The money is on the card again, so there is nothing to refund, but
the customer may not know why the order was cancelled: write them a word.

## 0.2.41 (December 2026)

Needs Adminium **0.4.0-rc.8 or later**, as 0.2.40 did. It updates an install on
0.2.40 in place and keeps every row.

- Licensed under MIT from this version (earlier versions stay AGPL-3.0); built
  on Adminium's MIT packages 0.4.4.

## 0.2.40 (December 2026)

Needs Adminium **0.4.0-rc.8 or later** (the previous release needed 0.3.99).
Update Adminium first, then the shop. It updates an install on 0.2.39 in place
and keeps every row. The update asks you to allow one thing in the dashboard:
the shop's settings read shows how new reviews go out (`reviews_publish`).
Allow it, or keep 0.2.39.

What is new:

- **How new reviews go out** is the owner's choice, in the desk's Settings ›
  Reviews: check each one first, publish at once and hold the ones Adminium's
  filter flags, or publish at once with no filter. A change applies to reviews
  sent after it. A new install and an updated one both start on checking each
  first; the Reviews screen says once that reviews can go on the shop at once.
- **Why a review waits**: the Reviews screen names what the filter found (an
  address, a phone number, shouting, the same words as another review, abuse),
  as the reason it was held or as advice while you check each one.
- **A review sent while the shop showed no reviews stays private** for good:
  Adminium keeps it so, and the desk never offers Publish for it.
- **Delete a review for good**, with a reason from a fixed list ("This can't be
  undone"). Only the Super Admin and the Admin see Delete. Hide stays for
  everyone else.
- **The customer is told what happened**: the review page promises what the
  shop's setting says (read first, or on the site now), and the thanks say
  whether the review is on the shop now or waits to be read. The order page's
  review says so too.
- **The review page's small fixes** (from the shared reviews module): the "Sent
  as" name line shows only where the review stays private, an Arabic full stop
  after a name, gutters on a phone, a long card title wraps, and the count shows
  once.
- **The shop's order link key is read the way the build fills it in**, so a
  hosted build always carries it.

If Forms & surveys was already on this server for another app, press Connect on
this app's page (Studio › Apps › Online Shop).

## 0.2.39 (December 2026)

Needs Adminium **0.3.99 or later**, as 0.2.38 did. It updates an install on
0.2.38 in place and keeps every row: the shop, the desk and every order read
as they did.

The update asks you to allow two things in the dashboard. Allow both, or keep
0.2.38:

- **the Owner and Manager roles' rules** on orders and order lines: staff may
  tick "Told about the review e-mail" on a counter sale, and never type the
  review columns;
- **what the shop's public endpoints show and take**: the settings read shows
  the two review switches (`reviews_on`, `reviews_public`), and the order doors
  take the "Don't send me a review request" box (`no_review_request`).

What is new:

- **The shop can ask a customer for a review after their order**, by e-mail:
  at 10:00 the day after the latest promised arrival (or the day after a pickup
  is handed over), about the dearest thing in the order, with one reminder four
  days later if no review came. Each e-mail carries a link to stop them; where
  your server cannot make one, it gives the shop's address to write to instead.
- **Asking starts off**, after this update and on a new install alike. A
  manager turns it on in the desk's Settings › Reviews ("Ask customers for a
  review"); until then the Reviews screen says where. Orders placed before the
  update are never asked, and a counter sale only when staff ticked "Told about
  the review e-mail".
- **A customer can say no** at the checkout ("Don't send me a review request
  after my order"), with a line saying what will happen, or later from the
  e-mail.
- **Forms & surveys keeps the reviews** (suggested add-on, 1.0.34 or later).
  Without it the shop asks nobody.
- **Nothing is published unless you publish it.** Every review waits on the
  desk's Reviews screen, where you publish it, hide it with a reason (now also
  "The author asked") or reply. "Show reviews on the shop" (on unless you turn
  it off) decides whether the shop shows any: off, the shop shows no reviews and
  no stars, and a review sent while it is off is never published.
- **New pages**: every published review (`/reviews`), and the page the e-mail's
  link opens. A product's reviews block is new too.
- **The "shipped" e-mail no longer asks for a review**: the request comes on
  its own, once the order has arrived.
- **The example privacy text** says the shop may e-mail a customer to ask for a
  review, and how a published review shows their name.
- **The desk's buttons** show their words in white and bold on the accent
  colour, as they were drawn: a primary button had dark words on indigo.

## 0.2.38 (December 2026)

Needs Adminium **0.3.99 or later** (the previous release needed 0.3.98). Update
Adminium first, then the shop. It updates an install on 0.2.37 in place: the
update changes no table and asks for no new permission, and the shop, the desk
and their words read as they did.

- **Change the shop's words on your server.** In Studio › Translations you can
  change any word the shop and the desk show, for this install or for every
  install, and your change stays across updates.
- **Your server's languages in the shop.** A language your server adds is
  offered in the shop's footer and in the desk's preferences. Until its words
  are written, the screens show English.
- **The news tick stays as shipped.** The sentences beside the box a customer
  ticks for news e-mails, and the lines under them, cannot be changed in the
  eight languages the shop ships, so they always match the wording the consent
  log keeps.
- **The legal lines stay the law's.** The order button, "Cancel a contract",
  the checkout's fixed lines, the legal guarantee and the model withdrawal form
  stay as written in the eight languages. In a language your server adds they
  read what was written there for every app, else English; "How your contract
  is made" reads English there.
- **Plurals in French and Czech** follow each language's own plural rules: every
  count reads as before.

## 0.2.37 (December 2026)

Needs Adminium **0.3.98** (it was 0.3.96). Update Adminium first, then the
shop. The update changes no table and asks for no new permission.

- **A look at a product counts on the Visitors tab.** Opening a product's page
  reads that product's own row, which Adminium counts under "Products". Lists,
  orders, baskets, accounts and gift cards are never counted.
- **The shop names each screen it shows.** Each screen is told to Adminium by
  its route name in the manifest, with two new names: the thanks after a
  newsletter sign-up and one of the owner's pages. Adminium decides whether any
  of it is counted; the demo sends nothing.
- **The visit banner and "Visit counting".** Where Adminium counts something
  and asks first, the shop draws the skin kit's banner in the server's own
  words and the shop's language, and a "Visit counting" link beside the legal
  links lets a shopper change, stop or delete what was counted. The shop keeps
  no consent of its own.

## 0.2.36 (December 2026)

Needs Adminium **0.3.96** (it was 0.3.93). Update Adminium first, then the
shop. The update changes no table; orders, the owner's pages and the shop's
look stay as they were.

- **Landing pages in the site page format.** The shop asks Adminium for the
  pages the owner makes with Landing pages in the new site page format, and
  draws them with the renderer Adminium draws its own pages with. A server that
  still sends the older page format is drawn as before, so the pages at
  /pages/ keep showing whichever one Adminium serves.
- **Skin contract 1.6** (skin kit 1.3) only says the shop takes its pages in
  the site format. A skin written for 1.5 or earlier works unchanged, and a
  skin's own pages may now be written in the site format too.
- A page may show any of the site format's icons, the arrows, menu, search,
  bag, cutlery, coffee, scissors, camera, music, gift, home and info among
  them.

## 0.2.35 (December 2026)

Needs Adminium 0.3.93, as 0.2.34 did. The update changes no table and asks for
no new permission.

- **A product's pictures on the desk.** The product page's Pictures card shows
  each picture in the shop's order, larger on a click, and lets the owner and
  the manager add pictures (several at once; PNG, JPEG or WebP of up to 5 MB),
  replace one, say what it shows, give it a colour, move it earlier or later,
  and remove it after asking. The manager, whose role opens only the desk,
  could not do this before: the card counted the pictures and sent people to
  the console. Pictures are read with the person's own sign-in, so a draft
  product's pictures show too.

## 0.2.34 (December 2026)

Needs Adminium **0.3.93** (it was 0.3.91). Update Adminium first, then the
shop. The update changes no table; the shop looks as it did.

- **Skins on the published contract may be under any licence.** The Online
  Shop is AGPL-3.0, with a permission under section 7 of that licence: a skin
  that uses only the published skin contract is its own work and may carry
  any licence. The built-in skin files (tokens and faces) are MIT.
- **The Skin pane says when a skin package is worn or chosen.** When the
  server's admin has chosen a skin package in Adminium, the pane says so and
  links to Studio > Skins; the shop's own choice stays saved underneath.
- **Skin contract 1.5** (skin kit 1.2) only adds: the page titles (the home
  hero's, a product's name and a text page's title) are marked as headings, a
  skin may set the order button's corner, and a link keeps a skin's colours
  inside the skin's own slots. A skin written for 1.4 works unchanged.
- **Built-in looks, listed for copies.** The skin contract names the five
  built-in looks (Outfitter, Soft, Editorial, Poster and Field Kit) so a copy
  of the shop can show and wear them.
- The preview tab shows a picture you chose but have not saved, from the
  picture itself, and Studio's tab is named "Skins", as the dashboard names it.

## 0.2.33 (6 December 2026)

Needs Adminium 0.3.91. Update Adminium first, then the shop. The update adds
columns to the shop's settings only; the shop looks as it did (Outfitter, the
home's usual sections) until you choose otherwise.

### Five skins, and your own colours over them

- **Skin** on the desk (for the owner and the manager): choose how the shop
  looks. Outfitter is the shop's own, as before; Soft, Editorial and Poster
  are the skins every Adminium shop app offers; Field Kit is new, made for
  this shop. Each draws the same pages with the same behaviour.
- Over the chosen skin: your accent and second accent, page and surface
  colours (light and dark), the faces for headings and text, the corners, a
  tagline, a hero and a story picture (each with its description), the home
  page's six sections in your order (hide any), the announcement's link words,
  and footer lines for your contact and up to six links to your social
  pages. A colour that would leave text hard to read is shown darker or
  lighter, and the pane says "Shown as #… so text stays readable".
- **Preview** opens the shop in a new tab with your unsaved changes, marked
  "Preview: not live"; **Make it live** there or on the pane. Customers see
  nothing until you do.
- The "Order and pay" button keeps the shop's own face, corners and colours
  in every skin and under any colours you choose.
- A skin package installed in Adminium still wins over the built-in skins;
  your colours, faces and corners apply over it too.

### Your landing pages inside the shop

- A live page from the Landing pages add-on now opens at
  `/pages/<address>` inside the shop, with the shop's header and footer, and
  is linked from both. A draft's address is the shop's own "not found" page.
  The Skin pane lists your landing pages with their state and a link to edit
  each.

### How your contract is made

- The checkout shows "How your contract is made" (folded, above the order
  button) and the terms page shows it in full: the steps to an order, that
  the shop keeps the contract text, and the languages it is made in, in
  Adminium's shared legal wording (legal-kit).

### Small changes

- The announcement is its own named region, so a screen reader can find it
  and skip it.
- A skin may show "incl. VAT, plus delivery" under a price while your
  prices include tax, and the chosen variant's SKU beside a product's
  details.
- The shop's name in the desk and in Adminium's sidebar is now "Online Shop"
  in every language (it said "Northline" where no shop name was set).
- The demo shows made-up product photos while a skin other than Outfitter is
  worn; a real shop never carries them.

### For skin authors

- Skin contract **1.4** (kit 1.1) only adds: the legal pages as routes, the
  live landing pages in the header and footer and as their own page view
  (`/pages/<address>`), the footer's tagline, contact lines and own links,
  the hero's count of new products, a price's note, the variant's SKU, and a
  text page's sections, contents and Print button. A skin written for 1.3
  works unchanged.

### After updating

1. Open **Skin** on the desk, choose a skin and press **Preview** to see it
   before customers do.
2. If you use Landing pages, check that the pages you want in the shop are
   live.

## 0.2.32 (3 December 2026)

Needs Adminium 0.3.87. Update Adminium first, then the shop. A server that
runs the shop for several businesses (one install per business) serves one
customer build to all of them: update every install of the shop back to
back. Until an install is updated, its shop keeps taking orders as before.

A shop still on 0.2.17 can update straight to this version now. Before,
the update stopped half way, because 0.2.28 made an order's e-mail address
optional and Adminium could not loosen the column; Adminium 0.3.87 does.

### Your legal texts are kept by Adminium now

- Your legal notice, privacy notice, terms and withdrawal information are
  kept by Adminium for this shop, in **Studio › Legal texts**. Each time you
  publish, they become a numbered version; a published version is never
  changed. The shop shows the newest one.
- At the update, the four texts you wrote in the shop's settings are copied
  there once, as **version 1**. Nothing you wrote is lost, and the update
  never stops on it: if the copy fails, Studio says so and the next update
  tries again. Until Adminium has a version, the shop keeps showing the
  texts from its settings.
- The desk's settings no longer have boxes for these texts. Its "Legal pages"
  card keeps the switch "Sells to consumers in the EU" and opens Studio ›
  Legal texts. Today's warnings now say what Adminium says is still missing:
  a legal notice, a privacy notice, terms or withdrawal information (while
  you sell in the EU), or the business named on them.
- Legal texts may now have headings, lists and links (a small Markdown).
- The business named on your legal pages, the EU model withdrawal form, your
  order e-mails and the pay page is this shop's own: the one you write in
  Studio › Legal texts, or else the name, address, e-mail and phone in the
  shop's settings. On a server with several shops, a shop never shows another
  business's name.

### Every order keeps the texts it was placed under

- A new order records the version of the legal texts the customer was shown,
  and when they accepted them. Its e-mails print the terms and withdrawal
  information of that version, never a text you published later.
- An order placed before this update has no version. Its e-mails print no
  terms or withdrawal information at all (never today's texts); they say the
  terms came with its first confirmation and that the customer can ask for a
  copy. The EU model withdrawal form is still included.
- If you publish new texts while someone is checking out, their order is not
  placed: the shop shows the new texts and they press "Order and pay" again.
- If you edit an order e-mail in Adminium and leave out its legal parts,
  Adminium adds them back when it sends it.

### The law's fixed lines

- The order button, "Cancel a contract" and its confirm button, and the
  checkout's lines about delivery and payment now use Adminium's shared legal
  wording (legal-kit), the same in every app. In German the order button now
  reads "Zahlungspflichtig bestellen".
- A piece made with the buyer's words now says "Made to your design: no
  right of withdrawal" while you sell in the EU (it said it "can't be
  returned", which is not what the law says).
- "Cancel a contract" now takes two declarations a day from one address and
  three an hour from one visitor. Its receipt is sent at once, at most 50 a
  day for the shop; one past that is kept as "Held: today's limit reached"
  and goes when you release it on the E-mails page.
- A cancellation's name and address are found by a privacy request now, and
  kept with the cancellation for as long as the law keeps it.

### Small changes

- Every press that creates a payment duty ("Order and pay", and the press
  again after a price changed, an item sold out or a code ended) is drawn the
  same way in every skin: the shop's own face and colours, never the amount.
  While it can't be pressed yet, it stays where the keyboard is and says so,
  instead of dropping out of reach.
- In the dark theme, words on a red button are dark, so they can be read.
- A skin's footer that shows the legal links too faintly no longer hides the
  shop's own legal links.

### After updating

1. Open **Studio › Legal texts** and check this shop's row: version 1 should
   hold the texts from your settings. Read them, and publish a new version
   if anything should change.
2. Check the **business** there: the name, address and e-mail your customers
   see. If the shop's settings don't say it the way your legal notice should,
   write it in Studio.
3. If you edited the order e-mails, send yourself a test order and check the
   legal parts read as you expect.

## 0.2.31 (2 December 2026)

Needs Adminium 0.3.85. With Adminium 0.3.86 the desk also follows the
person's light or dark, and a desk-only person's sign-in lands on the desk
without passing the dashboard. The gift cards screen needs Offers & gift
cards 1.0.39 (printed batches); with an older Offers it stays out of the
desk's menu.

### Selling in person

- **Sell**, a new section of the desk for the owner and the manager: tap the
  pieces the buyer takes (their words where a piece takes them), a name and,
  if they give them, an e-mail address and a phone, and how it reaches them:
  taken now, collected later, or sent by parcel. Adminium prices it as the
  checkout would, and "Cash received" saves the order, its lines and the cash
  payment in one write held to that total, then marks it paid, and handed over
  when they take it now. The screen works out the change from the cash given.
- Orders: `cash` is a way to pay (`orders.pay_method`, `payments.method`),
  `counter` says an order was taken at the counter (it needs no e-mail address,
  and the shop gets no "new order" e-mail for it), and **Handed over** is a
  new state for goods that go by no parcel, a pickup or a counter sale, from
  paid or packed. Its stock is taken then, when it was not packed first. The
  desk offers "Hand over" on such an order, and the shop's order page says
  handed over.

### A desk-only manager

- A **manager** role: the owner's whole desk, and only the desk. It is
  screens-only, so signing in opens the desk and Adminium refuses the
  dashboard; what only the dashboard uses (the console's pages, finding and
  erasing a customer) stays the owner's. The desk leaves out its links into
  the console for the manager.

### The person's own language and light/dark

- The desk opens in the language and light/dark the person's Adminium
  account keeps (the staff config's `locale` and `theme`), on its own address
  as inside the dashboard. A button in the top bar changes both, and saves
  them to the account, so the dashboard opens the same way.

## 0.2.30 (2 December 2026)

Needs Adminium 0.3.85.

- An order made by CSV import or through the API may leave `pickup` out.
  Adminium 0.3.85 judges a new order without it by the column's database
  default, a parcel, so it may name a parcel offer; a pickup offer still
  needs `pickup` set. Before, such an order was refused on its offer
  ("not allowed"), and only the desk's form, which sends its pickup switch,
  got through. The staff-made orders in the contract tests no longer send
  `pickup: false`, so they hold Adminium to it.

## 0.2.29 (2 December 2026)

Needs Adminium 0.3.83. The first release for everyone since 0.2.18: it also
carries the builds 0.2.19 to 0.2.28 below, made for one shop's server.

### The legal pages and "Cancel a contract" on every customer surface

- The shop's settings, which carry the legal notice, the terms, the privacy
  text and the withdrawal information, and "Cancel a contract" now stay open
  on every customer surface. On a surface the owner keeps for invited
  customers or for signed-in customers, or one switched off, a visitor who
  is not signed in can still read the legal pages and send a cancellation.
  Until now Adminium refused them there and asked them to sign in. The
  shop's catalogue, basket and checkout on such a surface stay closed as
  before.

### The shop's gate on a closed or members-only surface

- On a customer surface the owner keeps for signed-in or invited customers,
  or has switched off, the shop now says so instead of "We can't reach the
  shop just now" on every page. It reads which surface it is on from Adminium
  (0.3.83) and draws one of three pages in place of the screen:
  - "This shop is closed": the owner switched this surface off.
  - "Sign in to open this shop": the shop's own sign-in, by an e-mailed code
    (or the link in the same e-mail). The page says when the shop is for
    invited customers only. Once signed in, the shop opens where the
    customer was.
  - "This shop is for invited customers": signed in with an address the
    owner has not invited. It offers "Write to the shop" (the shop's
    e-mail) and "Sign in with another address".
- Each says that the legal pages, and "Cancel a contract" where the EU parts
  are on, open without signing in. The legal band stays under it, and those
  pages and the sign-in page stay open. The search, the categories, the
  account, the basket, the menu and the newsletter box are hidden while the
  gate is up. The owner's name for the surface shows above the heading.
- A sign-in link or code for another of the shop's surfaces takes the
  customer to that surface's address. Adminium spends nothing on it here, so
  the same link still works there.
- A surface Adminium closed outright (its key taken back) shows only "This
  shop is closed".
- In all eight languages.

### "Cancel a contract" takes fewer digits

- The order number takes at most eight digits and "Which items" at most
  six (they took twenty). The receipt repeats what was typed to whatever
  address was given, so it must never carry a phone number. The form says so
  on the field before step 2: "That's more numbers than this box takes. Leave
  out any phone number."
- The form also says on its field what Adminium refuses in the name, the
  order number or the items (a web or e-mail address, or one of
  `/ # @ < > = %`), instead of failing at step 2. A field Adminium refuses
  anyway takes the form back to step 1, with the message on that field.
  "Which items" is sent on one line.

### Who sees the legal parts of Today

- The warnings about an empty legal page now show to whoever may change the
  shop's settings, and "Cancellations to check" to whoever may check a
  cancellation. Before, both went by the role's name and showed only to the
  Owner role. A role the admin makes with those permissions now sees them,
  and the Packer still sees neither.

## 0.2.28 (unreleased: built for one shop's server)

- A guest's goods may go without an e-mail address where the shop allows
  it: for every order (Settings, "E-mail optional at checkout") or with a
  shipping service that says so ("E-mail optional with this service"). Both
  are off to begin with. The checkout asks the e-mail as optional there,
  says what a buyer misses without one, and asks for it again when the
  service chosen needs it.
- Adminium holds the order to it: `orders.email` is required while the
  order's `email_needed` is 1, worked out from the shop's setting and the
  service when it is placed. Such an order comes through a door of its own
  (`_verified_8` parcel, `_verified_9` pickup), online only, that takes no
  e-mail and so finds and makes no customer. Its e-mails are logged as
  skipped; the confirmation tells the buyer to keep the order's link. Gift
  cards and bank transfers still need an e-mail.
- Updating: `orders.email` may be empty in the database (the rule above
  still asks it); new columns on settings, shipping services, shipping
  offers and orders; two new order doors.

## 0.2.27 (unreleased: built for one shop's server)

- The Orders list shows the buyer's e-mail and phone after the name.
  Adminium 0.3.83's page for one order shows only the list's columns, so
  neither could be seen there without opening the form, and the shop rings
  a pickup's buyer. A list takes eight columns at most: the kind and what
  is paid gave way (the total and what is left to pay say it).

## 0.2.26 (unreleased: built for one shop's server)

- Merges main's 0.2.18 release: the buyer's words leave with the customer,
  and main's double opt-in (one sentence for the checkout and the footer
  box, wording version 2; the box reads whether a yes waits from Adminium's
  answer). This branch's own box tick is gone.
- A guest may place ten orders a day from one e-mail address (it was
  three). Every order counts, an unpaid or abandoned one too, so three
  locked out a real buyer who had left the pay page twice. Six an hour per
  visitor and the human check stay.
- That limit, when reached, is said: "We can't take another order from this
  e-mail address online right now. Write to us at …", with the shop's
  address. It read "That didn't go through. Try again in a moment.", and
  trying again never works.

## 0.2.25 (unreleased: built for one shop's server)

- The checkout wears the shop's own announcement, header and footer, as
  every other page: skin contract 1.3 makes it a rules screen (it was
  bare, with the shop's own reduced header, "Secure checkout" and "Back to
  basket", and no footer). Its main content stays the shop's own. A skin
  written for 1.0 to 1.2 fits 1.3 unchanged.

## 0.2.24 (unreleased: built for one shop's server)

- Fixes 0.2.23, which refused every basket and checkout dry run ("That
  didn't work"). A parcel order now says it is not a pickup (`pickup: false`
  in its door's defaults), as a pickup order says it is one: Adminium judges
  `orders.offer_id`'s `linkable.same` on the values a write carries, with
  its entry's defaults, never on the column's database default, so an order
  that left `pickup` out matched no service. A test now checks that every
  door writing `offer_id` gives each `same` pair a value.

## 0.2.23 (unreleased: built for one shop's server)

- Pickup: a shipping service can be collected, not sent (its new "Pickup"
  switch, and a note the checkout shows under its name). Choosing it asks no
  street, city or postcode; the order goes through two new doors (goods
  paid online, and by bank transfer) that set `orders.pickup` and take the
  name, the region, the service and a phone number. An order and its offer
  must agree on pickup (`linkable.same`). The order keeps the note it was
  placed with.
- A phone number: asked with a pickup, optional with a parcel, checked as
  Adminium checks `format: "phone"` (a slash is read as a space). It shows
  on the order's form, as a call link on the desk's order, and as a row in
  the staff "new order" e-mail when one was given. Packers see whether an
  order is a pickup.
- The delivery step lists the services before the street where one of them
  is a pickup.

## 0.2.22 (unreleased: built for one shop's server)

- The Orders list opens on the number, the date, the name, the status, the
  kind, the total, what is paid and what is due. It showed the table's first
  columns before (shipping, goods, no total), so a gift card order read
  €0.

## 0.2.21 (unreleased: built for one shop's server)

- A gift card the basket sells that Offers won't make (its amount outside
  the shop's least and most, or cards paused) is said at the checkout before
  the order button, which waits: "A gift card in your basket can't be sold
  at this amount right now." Adminium tells a shopper only "not valid" for
  any no of the gift-card ledger, and the shop said "We don't know that gift
  card" though no card was typed in to pay. That message stays for a card
  typed in.

## 0.2.20 (unreleased: built for one shop's server)

- The header's search panel draws at the app's root, under its icon, as the
  menu sheet does. 0.2.19 drew it inside the header slot, where a skin's
  next row (its own host, stacked after) covered it and the slot clipped it.

## 0.2.19 (unreleased: built for one shop's server)

- A list past one page is read to its end: the shop asks every list by
  cursor, the first page with an empty one, as Adminium names a next page
  only then. Before, a list of more than 100 rows stopped at its first page
  (110 size options showed 100 in the filters), and the listing never
  offered more than its first twelve.
- The listing shows twelve, then six more each time its last row comes into
  view; "Load more" stays for a keyboard.
- A product with one picture, or none, shows it alone: the thumbnails show
  only when there are two or more to choose between.
- The header's search is an icon on a wide screen, whose field opens in a
  panel under it (Escape, a press outside or a search closes it); signing in
  is the user icon alone, its words for a reader.

## 0.2.18, one shop's build (merged into the release below)

- The phone's menu closes when one of its links is pressed.
- Gift cards and Help follow the categories in the header on a wide screen
  too, as they do in the phone's menu. In a skin's own row the links wrap,
  centred, rather than run off the page; the shop's own header shows the two
  from 1200 px.
- This build also confirmed newsletter sign-ups by e-mail in its own way;
  the merge keeps the release's (one sentence for the checkout and the box,
  wording version 2, and the box's answer saying whether the yes waits).

## 0.2.18 (1 December 2026)

Needs Adminium 0.3.83.

### The buyer's words leave with the customer

- Erasing a customer (Privacy, from the dashboard) or their own "Delete my
  details" now empties the words they had printed on every line of their
  orders, and on the pieces they sent back, even on orders the tax law
  keeps: the words, the words as ordered, the words as shown, the line's
  label and the owner's reason for changing them. Nothing else of the line
  changes, and nobody else's lines. The erasure's preview counts the same
  lines it empties. A return asked through the order's own link is reached
  through its order. An order placed in the customer's address without
  signing in is linked to them by that address, so its words go too.
- A line made with the buyer's words keeps counting its pieces as made with
  words after they are erased: a later save of the line no longer reopens a
  paid order to the customer's cancel, or a piece to a return that isn't
  faulty. The count is taken when the line first holds words (as a rule,
  when it is ordered) and no longer follows a change of the quantity.

### Newsletter sign-ups confirmed by e-mail in the EU

- Where the shop is in the EU or the EEA (the shop country on the pay page,
  else the database's time zone), a yes to news from the footer box, the
  checkout or the account waits until the person presses Confirm in the
  mail Adminium sends them: until then nothing is logged and their news
  stays off. The box and the account say "Almost there — check your inbox
  to confirm"; elsewhere the yes counts at once, as before, and the box
  says "You're on the list". The box still asks for no sign-in code.
- A yes ticked at checkout that waits for the click is named on the
  order's confirmation: "Check your inbox to confirm your newsletter
  sign-up." (also after paying on the pay page). A yes that counted at
  once adds nothing there.
- The welcome e-mail goes once the yes counts: at once, or on the click.
- Adminium sends the confirm mail itself, with or without Forms & surveys:
  the add-on is no longer offered for it, and its feature "Confirm
  newsletter sign-ups by e-mail" is gone (it never sent one).
- The sentence kept with a yes in the consent log is the shop's own and
  names no shop ("Send me news and offers from this shop. You can stop
  them from any e-mail."), in all eight languages (version 2). Version 1
  named the sample shop on every install.

### Updating

- Order lines: "Pieces made with words" is no longer worked out from the
  words; lines already there keep the count they have.
- The newsletter box's answer now reads back whether the yes waits: the
  update asks to widen the box's public read by its news column.
- Adminium warns on install or update when it cannot send the confirm mail
  yet (no mail server, or no public address): nobody in the EU is signed up
  until it can.

## 0.2.17 (unreleased: built for one shop's server)

- The footer's newsletter box takes a yes from anybody again, with no
  sign-in code first: a sign-in code reaches only an address that is
  already a customer's, so 0.2.16's way never sent one to a new
  subscriber. Adminium finds or makes the customer for the address and logs
  the yes; with Forms & surveys a confirm mail asks the address too. The
  update asks once to allow the box's create from visitors not signed in
  (three a day for one address, five an hour from one visitor).

## 0.2.16 (unreleased: built for one shop's server)

- The footer's newsletter box works for a shopper who is not signed in: it
  sends the sign-in code to the address first and takes the yes once the
  code is in (until now it failed for them with "That didn't go through").
  Signed in as another address, it waits for the address typed. Broken
  since the box first asked for a signed-in yes.

## 0.2.15 (unreleased: built for one shop's server)

### The buyer's words on a piece

- A product may take the buyer's own words, printed on it: a child's name
  on a sleeve, a name on a bag or a bottle (Products → "The buyer's words",
  or the dashboard's product page). It says how many characters it takes
  (1 to 40), what the product page asks for and a hint under it. A product
  that takes words always needs them: sell the plain item as a product of
  its own.
- The product page asks for the words inside its buy controls, so every
  skin that places them gets the field (skin contract unchanged). It counts
  them as Adminium does, says at once when they are too long or hold a mark
  it can't print (emoji, `@`, `/`, `#`, more than four digits), and Add
  goes to the field until they fit.
- A line is its size and its words: two hoodies in one size with two names
  are two lines, in the basket, the order, the desk, the packing slip and
  the e-mails, and the same name twice is one line of two. A size's stock
  is shared by its lines.
- Adminium holds the words on every order: none on a product that takes
  none, never longer than the product allows, plain text. The answer to
  placing an order carries none back.
- The receipt keeps colour and size only: a tax record does not keep a
  child's name. The review a customer writes never shows the words.
- Pieces made with the buyer's words never come back but faulty: the
  product page, the checkout's main points and the confirmation say so (in
  the EU: no right of withdrawal for them, § 312g(2) no. 1 BGB), the
  return form takes them only as "Faulty", and the desk never puts them
  back on the shelf. A paid order holding them is not the customer's to
  cancel (they may be printed already); an unpaid one still is.
- The owner may change the words while an order is not yet packed, on the
  customer's word and with a reason: what was ordered stays on the line,
  and the customer gets the new e-mail "Words changed on an order".
- The packing desk lists every name to print, with its order, under the
  pick list.
- "Order again" brings the words back, held to the product as it is now; a
  line whose words no longer fit is left out and named.

### Updating

- The update adds columns to Products, Variants, Order lines, Orders and
  Returned pieces, and the e-mail kind "order-words-changed".
- The order lines table no longer keeps one row per order and size. A shop
  installed before still keeps that key in its database until it is dropped
  (the next engine release offers it with the update; until then the owner
  drops it once), and two names in one size are refused until then.
- Order again's, the returns form's and the basket's labels name a line's
  words where two lines of one product would otherwise read the same.
## 0.2.14 (2026-11-30)

- The shipping page of a shop outside the US says where it ships by
  country ("We ship to Germany and Austria.") and its VAT ("All prices
  include 19% VAT", or with no VAT charged, that no VAT is shown), not
  the 50 states and their sales tax.
- Settings: "Shipping page text" and "Returns text". Set, each replaces
  what the shipping page says on its own (delivery, where it ships, tax;
  the returns part). The shipping table and any closures still show.
  Updating asks to widen the public read by the two new settings.

## 0.2.13 (2026-11-30)

- Skin contract 1.2: the footer may place the `legal` host, the shop's own
  legal links (legal notice, terms, privacy, shipping, and with the EU parts
  on the withdrawal information and "Cancel a contract"). While a skin's
  footer shows it and it can be seen, the legal band after the footer steps
  aside, so the links appear once; everywhere else the band stays.
- Skin contract 1.2: `header` and `footer` get `theme` (`light` or `dark`),
  the look the page is drawn in now, following the shopper's choice and the
  device's while it is "System", so a skin can draw a logo made for a dark
  ground. The footer also gets `info`: its help and about pages that the
  `legal` host does not carry.
- The listing's price filter takes a range, from and to, with two handles;
  its words ("Any price", or "€10.00 – €40.00") are in the text's face.
- Size filter boxes centre their words; every drop-down menu draws its arrow
  set in from the edge, in the text's colour.
- The newsletter box offers new items: "Never miss a new item in the shop",
  ticked as "Tell me about new items" (in all eight languages), and its tick
  sits level with its words. German: "In stock" is "Auf Lager".
- The owner's own texts on the help pages (legal notice, terms, privacy,
  About) keep the line breaks they were typed with, so an address reads as
  lines.

## 0.2.12 (2026-11-30)

- New setting, "Browser tab icon" (Settings, beside the logo): a small square
  picture the browser tab shows. Without one the tab shows the logo, and
  without that the icon the build ships. The picture is public like the logo,
  so updating asks once to allow the wider public read (`tab_icon`).

## 0.2.11 (2026-11-30)

- The browser tab's icon is the shop's logo from Settings, as the tab's title
  is its name. A shop without a logo keeps the icon the build ships.

## 0.2.10 (2026-11-30)

### Shop language and theme

- New setting, "Shop language" (Settings, beside the home page words): set
  it, and every shopper sees the shop in that language, whatever their
  browser asks or they chose before, and the footer offers no language
  menu. Empty (as before), each shopper gets their own of the eight. The
  setting is public like the other shop words, so updating asks once to
  allow the wider public read (`shop_language`).
- The footer's theme menu is now three buttons, System, Light and Dark, each
  with its icon, the chosen one filled.
- Skin contract 1.1: the `language` host may be drawn as off (a shop with one
  language). A skin still places it in its footer.

### Category pictures

- A category may have a picture (Categories → Picture). The home page's
  category tiles show it in place of the icon: Northline as a small photo,
  a skin through `home.categories`' `picture`, which until now was always
  empty. The picture is public like the product photos, so updating asks
  once to allow the wider public read (`picture` on categories).
- The theme buttons' "Appearance" heading is for screen readers only: the
  buttons say what they do.

### Fixes

- A basket line shows its product's photo (its colour's, else the product's
  first) in the basket, on the checkout and on the paid page, instead of the
  category icon. A basket kept from before shows the product's card photo
  once a list has loaded it, else the icon as before.
- On a domain mapped to the shop in Adminium (Studio → the app's domains), the
  shop's links and its address bar now stay at the domain's root
  (`https://shop.example/p/…`). Before, the first click wrote the build's
  mount, `/apps/ecommerce-shop/customer/…`, into every address.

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
- The wide home page ends flush on the footer: with a 1.1 skin, `main#main`
  drops its 20 px bottom padding, so a closing banner meets the footer, and
  the skin spaces its own last section.
- A product's page is three slots, and from 1.1 it is a free screen (it was a
  rules screen):
  - `product.info` is the top: `name`, `category` (label and link),
    `price` (the chosen variant's, a figure), `sku`, `blurb` and the owner's
    `promises`. The shop's own controls are hosts the skin places:
    `gallery` (the pictures and thumbnails), `buy` (colour, size, the size
    guide's button, quantity, Add to basket, "Tell me when it's back"),
    `stock` (Inventory's words) and `rating` (the link to the reviews, empty
    with none). `gallery` and `buy` are required: a skin that leaves either
    out gets Northline's top.
  - `product.details`: the description as rich text, the specs as
    label/value pairs, the promises, and a link to the shipping page, with
    the words `details`, `specs` and `shipping`.
  - `product.related` ("Goes well with"): its cards, with the word `title`; a
    skin draws them with its own `@product.card`.
  - The breadcrumbs, the reviews and the size guide's dialog stay the
    shop's. The price is said aloud from inside the `buy` host when a choice
    changes it, however the skin draws it.
  - A skin without these slots (every 1.0 skin) gets Northline's page in
    them, as before. The only change for such a skin is that the page's body
    text is now in the skin's text face, as on the home page and the
    listings; prices and figures keep the shop's own face.
