/**
 * THE SHOP'S SKIN PANE (the desk's Skin screen, the owner's and the
 * manager's; comp P7 part C, "Legal Texts and Look Panes" › ConsoleSkins):
 * what customers see of the shop, every part empty by default so the skin
 * decides.
 *
 *   - The skin (Outfitter, Soft, Editorial, Poster, Field Kit), each
 *     thumbnail in its own colours, the one picked in the owner's colours and
 *     corners; and the skin package worn over it, when one is (chosen in
 *     Studio › Skins, CD17/CD28; plan 86 N14), said apart when the server's
 *     admin chose it for every shop, with a link to Studio › Skins for
 *     someone who may open it.
 *   - The line under the shop's name.
 *   - The colours: the accent, a second accent, the page background and the
 *     surface, each a light value and an optional dark one. Hex values only:
 *     one that is not can't be saved. A colour that would make text hard to
 *     read is shown as a nearby one that reads, and the pane says so ("Shown
 *     as … so text stays readable"), worked out by the same hold the shop
 *     draws with (`../../shop/brand.ts`), over the chosen skin.
 *   - The faces for headings and for text, from the chosen skin's own list,
 *     and the corners.
 *   - The home page's six sections in order (moved with buttons, from the
 *     keyboard too, the focus following), each shown or not.
 *   - The hero and story pictures, and what each shows in words.
 *   - The announcement: on or off, its line, its link (a page of the shop's,
 *     or an address, CD19) and the link's words.
 *   - The footer: contact lines (in place of the address line), and links to
 *     the shop's pages elsewhere (a network of the list, `https:` only).
 *   - The Landing pages, each with its state and the way to its editor
 *     (Adminium 0.3.91's `landing-pages`): live ones are in the shop's nav and
 *     footer.
 *
 * Nothing reaches customers until "Make it live". EVERY FIELD MARKS THE PANE
 * CHANGED, and a field that can't be saved keeps "Make it live" off with the
 * bar naming it (CD55). Preview opens the shop in a new tab with the unsaved
 * values, marked "Preview: not live", through the skin kit's handshake (a
 * one-time number in the address's fragment, never a query string on the
 * live shop, CD29); the demo shows its own shop instead. Never CSS, HTML or
 * script: every value is a colour, a choice from a list, plain words, a
 * checked link or a picture Adminium checked.
 *
 * An install a release behind has none of these columns: the pane shows only
 * the fields its settings row has, and writes only those.
 *
 * The desk is staff: no skin reaches it. The pane is drawn in the desk's own
 * idiom (`../ui.tsx`, `../desk.css`), with its own classes (`../skin.css`).
 */
import { mix } from "@adminiumjs/skin-kit";
import { createPreviewHost, pictureTypeOf, PREVIEW_PICTURE_MAX, type PreviewHost } from "@adminiumjs/skin-kit/preview";
import { ArrowDown, ArrowUp, Check, CircleAlert, CircleCheck, CircleDot, ExternalLink, Eye, FileText, Image as ImageIcon, LayoutList, Megaphone, Moon, Package, Palette, PanelBottom, Plus, Trash2, Type, Upload } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { holdTheme } from "../../shop/brand.ts";
import { FACE_CATALOGUE, FACES, LOOKS } from "../../shop/looks/data.ts";
import { SKIN_IDS, type SkinId } from "../../shop/looks/ids.ts";
import { COLOUR_COLUMNS, COLOURS, hexOf, MAX, NETWORKS, PICTURE_COLUMNS, PREVIEW_SHAPE, type Colour, type HomeSection, type PictureSlot, type Theme } from "../../shop/theme.ts";
import { useT, type MessageKey, type TFunction } from "../../i18n/index.tsx";
import { useData, useEnv, useRun } from "../env.tsx";
import type { SkinPackage, StaffLandingPages } from "../door.ts";
import { changedParts, draftOf, hasProblems, ownerOf, previewOf, problemsOf, saveOf, takes, withSkin, type FreshPicture, type Part, type SkinDraft } from "../skinDraft.ts";
import { Card, Chip, Switch } from "../ui.tsx";
import { text, type Row } from "../wire.ts";

import "../skin.css";

const NAME: Record<SkinId, MessageKey> = { northline: "skin.name.northline", soft: "skin.name.soft", editorial: "skin.name.editorial", poster: "skin.name.poster", fieldkit: "skin.name.fieldkit" };
const NOTE: Record<SkinId, MessageKey> = { northline: "dskin.note.northline", soft: "dskin.note.soft", editorial: "dskin.note.editorial", poster: "dskin.note.poster", fieldkit: "dskin.note.fieldkit" };
const COLOUR_NAME: Record<Colour, MessageKey> = { accent: "dskin.c.accent", accent2: "dskin.c.accent2", bg: "dskin.c.bg", surface: "dskin.c.surface" };
const COLOUR_HELP: Record<Colour, MessageKey> = { accent: "dskin.c.accent.help", accent2: "dskin.c.accent2.help", bg: "dskin.c.bg.help", surface: "dskin.c.surface.help" };
/** Each colour's token, and the token of the words drawn on it. */
const COLOUR_TOKEN: Record<Colour, [string, string]> = { accent: ["--accent", "--accent-fg"], accent2: ["--accent-2", "--accent-2-fg"], bg: ["--bg", "--fg"], surface: ["--surface", "--fg"] };
const SECTION_NAME: Record<HomeSection, MessageKey> = { hero: "dskin.sec.hero", new: "dskin.sec.new", featured: "dskin.sec.featured", categories: "dskin.sec.categories", story: "dskin.sec.story", benefits: "dskin.sec.benefits" };
const SECTION_HELP: Record<HomeSection, MessageKey> = { hero: "dskin.sec.hero.help", new: "dskin.sec.new.help", featured: "dskin.sec.featured.help", categories: "dskin.sec.categories.help", story: "dskin.sec.story.help", benefits: "dskin.sec.benefits.help" };
const PART_NAME: Record<Part, MessageKey> = {
  skin: "dskin.part.skin",
  tagline: "dskin.part.tagline",
  colours: "dskin.part.colours",
  faces: "dskin.part.faces",
  shape: "dskin.part.shape",
  sections: "dskin.part.sections",
  pictures: "dskin.part.pictures",
  announcement: "dskin.part.announcement",
  footer: "dskin.part.footer",
};
const SHAPES = ["square", "soft", "round"] as const;
const SHAPE_NAME: Record<(typeof SHAPES)[number], MessageKey> = { square: "dskin.shape.square", soft: "dskin.shape.soft", round: "dskin.shape.round" };
/** A corner's radius in the thumbnails and the corner marks, per shape and per skin's own. */
const RADIUS: Record<string, number> = { square: 1, soft: 5, round: 10 };
const OWN_RADIUS: Record<SkinId, number> = { northline: 7, soft: 10, editorial: 1, poster: 4, fieldkit: 2 };
const DEVICE_FACE: Record<string, MessageKey> = { system: "dskin.face.system", serif: "dskin.face.serif", rounded: "dskin.face.rounded" };
/** The shop's own pages an announcement may link to, in the shop's own words for them. */
const LINK_PAGES: [string, MessageKey][] = [
  ["shop", "shop.nav.all"],
  ["new", "shop.home.new"],
  ["gift-cards", "shop.nav.giftCards"],
  ["about", "shop.footer.about"],
  ["help-shipping", "shop.footer.shipping"],
  ["help-contact", "shop.footer.contact"],
];
const PICTURE_NAME: Record<PictureSlot, MessageKey> = { hero: "dskin.hero", story: "dskin.story" };
const PICTURE_HINT: Record<PictureSlot, MessageKey> = { hero: "dskin.hero.hint", story: "dskin.story.hint" };
/** Studio › Skins, where the skin package is chosen (for this shop, or by the server's admin for every one). */
export const STUDIO_SKINS = "/studio/add-ons#skins";
const STATE_NAME: Record<string, MessageKey> = { live: "dskin.pages.live", draft: "dskin.pages.draft", off: "dskin.pages.off" };

type Held = ReturnType<typeof holdTheme>;

const faceName = (t: TFunction, face: string): string => (DEVICE_FACE[face] === undefined ? (FACES[face]?.name ?? face) : t(DEVICE_FACE[face]!));

/** A sentence with one value set in it, by the `{name}` blank: the value drawn as a node. */
function withValue(sentence: string, blank: string, value: ReactNode): ReactNode {
  const at = sentence.indexOf(`{${blank}}`);
  if (at === -1) return sentence;
  return (
    <>
      {sentence.slice(0, at)}
      {value}
      {sentence.slice(at + blank.length + 2)}
    </>
  );
}

/** A colour in the desk's mono, kept whole and left to right. */
const Hex = ({ children }: { children: ReactNode }) => (
  <bdi className="dk-fig" dir="ltr">
    {children}
  </bdi>
);

/** One skin as a thumbnail: its own colours, or the owner's while it is the one picked. Drawn as SVG paint, never a style. */
function Thumb({ skin, draft, name, live, onPick }: { skin: SkinId; draft: SkinDraft; name: string; live: boolean; onPick: () => void }) {
  const t = useT();
  const checked = draft.skin === skin;
  const held = useMemo(() => holdTheme(checked ? ownerOf(draft) : null, LOOKS[skin]), [skin, draft, checked]);
  const tk = held.tokens.light;
  const heading = FACE_CATALOGUE[(checked ? held.faces.heading : null) ?? LOOKS[skin].faces.heading[0]!]!.stack;
  const radius = checked && draft.shape !== "" ? RADIUS[draft.shape]! : OWN_RADIUS[skin];
  const line = mix(tk["--fg"]!, tk["--surface"]!, 16);
  const id = `sk-thumb-${skin}`;
  return (
    <label className="sk-thumb" data-checked={checked || undefined} htmlFor={id}>
      {/* A picture laid out left to right in any language: its words sit where its boxes are. */}
      <svg className="sk-mini" viewBox="0 0 160 96" direction="ltr" aria-hidden="true" focusable="false">
        <rect width="160" height="96" fill={tk["--bg"]} />
        <text x="8" y="15" fill={tk["--fg"]} fontFamily={heading} fontSize="9" fontWeight="800">
          {name}
        </text>
        <rect x="126" y="9" width="12" height="3" fill={tk["--fg"]} opacity="0.45" />
        <rect x="142" y="9" width="12" height="3" fill={tk["--fg"]} opacity="0.45" />
        <rect x="8" y="22" width="144" height="30" rx={radius} fill={tk["--accent"]} />
        <rect x="15" y="31" width="64" height="5" rx="2" fill={tk["--accent-fg"]} opacity="0.9" />
        <rect x="15" y="40" width="40" height="4" rx="2" fill={tk["--accent-fg"]} opacity="0.6" />
        <rect x="8.5" y="58.5" width="45" height="30" rx={radius} fill={tk["--surface"]} stroke={line} />
        <rect x="57.5" y="58.5" width="45" height="30" rx={radius} fill={tk["--surface"]} stroke={line} />
        <rect x="106.5" y="58.5" width="45" height="30" rx={radius} fill={tk["--accent-2"]} />
      </svg>
      <span className="sk-thumb-head">
        {/* A press on the radio itself is heard as a click too, as the label's is. */}
        <input id={id} type="radio" name="sk-pick" className="sk-radio" checked={checked} onChange={onPick} onClick={onPick} />
        <span className="dk-strong">{t(NAME[skin])}</span>
        {live ? <Chip tone="pos">{t("dskin.live")}</Chip> : null}
      </span>
      <span className="sk-thumb-note">{t(NOTE[skin])}</span>
    </label>
  );
}

/** The colour as shown, with the words drawn on it: SVG paint, never a style. */
function Swatch({ fill, words }: { fill: string | null; words: string }) {
  return (
    <svg className="sk-sw" viewBox="0 0 26 26" aria-hidden="true" focusable="false">
      <rect x="0.5" y="0.5" width="25" height="25" rx="6" fill={fill ?? "none"} className="sk-sw-box" />
      {fill === null ? null : (
        <text x="13" y="16.5" textAnchor="middle" fill={words} fontSize="9.5" fontWeight="800">
          Aa
        </text>
      )}
    </svg>
  );
}

/** One colour in one theme: its field, its swatch with words on it, and what the shop does with it. */
function ColourField({ colour, theme, value, held, skin, onChange }: { colour: Colour; theme: Theme; value: string; held: Held; skin: SkinId; onChange: (v: string) => void }) {
  const t = useT();
  const id = `sk-c-${colour}-${theme}`;
  const typed = value.trim();
  const hex = hexOf(typed);
  const invalid = typed !== "" && hex === null;
  const [token, on] = COLOUR_TOKEN[colour];
  const tokens = held.tokens[theme] as Record<string, string>;
  const shown = tokens[token] ?? LOOKS[skin].tokens[theme][token] ?? "#000000";
  const own = (colour === "accent" ? LOOKS[skin].accent[theme] : LOOKS[skin].tokens[theme][token]) ?? shown;
  const msg: { tone: "danger" | "warn" | "plain" | "pos"; body: ReactNode; Icon: typeof Check } = invalid
    ? { tone: "danger", Icon: CircleAlert, body: withValue(t("dskin.c.invalid", { hex: "{hex}" }), "hex", <Hex>{own}</Hex>) }
    : hex !== null && shown !== hex
      ? { tone: "warn", Icon: Eye, body: withValue(t("dskin.c.shown", { hex: "{hex}" }), "hex", <Hex>{shown}</Hex>) }
      : typed === "" && theme === "dark"
        ? { tone: "plain", Icon: Moon, body: t("dskin.c.empty") }
        : { tone: "pos", Icon: Check, body: t("dskin.c.ok") };
  return (
    <div className="dk-field">
      <label htmlFor={id}>{theme === "light" ? t("dskin.light") : t("dskin.dark")}</label>
      <span className="sk-hex" data-invalid={invalid || undefined}>
        <Swatch fill={invalid ? null : shown} words={tokens[on] ?? "#000000"} />
        <input id={id} dir="ltr" value={value} maxLength={9} spellCheck={false} autoComplete="off" placeholder={theme === "dark" ? t("dskin.c.own", { hex: own }) : own} aria-invalid={invalid} aria-describedby={`${id}-msg`} onChange={(e) => onChange(e.target.value)} />
      </span>
      <span id={`${id}-msg`} className="sk-msg" data-tone={msg.tone}>
        <msg.Icon size={13} aria-hidden="true" />
        <span>{msg.body}</span>
      </span>
    </div>
  );
}

function moved<T>(list: readonly T[], i: number, by: -1 | 1): T[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return [...list];
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}

/** After a move, the focus follows the pressed button to the row's new place (or its other button at an end). */
function useFocusAfterMove(): (id: string, fallback: string) => void {
  const pending = useRef<[string, string] | null>(null);
  useEffect(() => {
    if (pending.current === null) return;
    const [id, fallback] = pending.current;
    pending.current = null;
    const el = document.getElementById(id) as HTMLButtonElement | null;
    (el !== null && !el.disabled ? el : document.getElementById(fallback))?.focus();
  });
  return (id, fallback) => {
    pending.current = [id, fallback];
  };
}

/** The desk's Skin screen. */
export function SkinScreen() {
  const t = useT();
  const data = useData();
  const { door } = useEnv();
  const mayEdit = door.who().can("settings", "update");
  return (
    <div className="dk-screen sk-pane">
      <div className="dk-head">
        <h1 className="dk-h1">{t("dskin.title")}</h1>
      </div>
      {data.settings === null ? <div className="dk-empty">{t("desk.set.none")}</div> : !mayEdit ? <p className="dk-banner">{t("dskin.ownerOnly")}</p> : <SkinForm settings={data.settings} />}
    </div>
  );
}

function SkinForm({ settings }: { settings: Row }) {
  const t = useT();
  const { door, previewHere } = useEnv();
  const categories = useData().categories;
  const { run } = useRun();
  const focusAfter = useFocusAfterMove();
  const columns = useMemo(() => takes(settings), [settings]);
  const saved = useMemo(() => draftOf(settings), [settings]);
  const savedKey = JSON.stringify(saved);
  const [state, setState] = useState<{ base: SkinDraft; draft: SkinDraft }>({ base: saved, draft: saved });
  // A fresh read: the draft follows it while nothing is unsaved, and keeps the owner's changes otherwise.
  useEffect(() => {
    setState((prev) => (changedParts(prev.draft, prev.base).length === 0 ? { base: saved, draft: saved } : { base: saved, draft: prev.draft }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);
  const { draft, base } = state;
  const live = useRef({ draft, base });
  live.current = { draft, base };
  const [busy, setBusy] = useState(false);

  const [pkg, setPkg] = useState<SkinPackage | null>(null);
  const [mayStudio, setMayStudio] = useState(false);
  useEffect(() => {
    let on = true;
    void door.skinPackage?.().then((got) => on && setPkg(got));
    void door.mayOpenStudioSkins?.().then((may) => on && setMayStudio(may));
    return () => {
      on = false;
    };
  }, [door]);

  const [pages, setPages] = useState<StaffLandingPages | "loading" | "failed">("loading");
  useEffect(() => {
    let on = true;
    if (door.landingPages === undefined) setPages({ addOns: [], pages: [] });
    else
      door.landingPages().then(
        (got) => on && setPages(got),
        () => on && setPages("failed"),
      );
    return () => {
      on = false;
    };
  }, [door]);

  const makeLive = async (): Promise<boolean> => {
    const { draft: d, base: b } = live.current;
    if (hasProblems(problemsOf(d))) return false;
    const values = saveOf(d, b, columns);
    if (Object.keys(values).length === 0) return true;
    setBusy(true);
    try {
      const ok = await run(async (dd) => {
        await dd.saveSettings(settings, values);
        return t("dskin.saved");
      });
      // Saved: what is live now is the draft, until the settings are read again.
      if (ok) setState((prev) => ({ base: prev.draft, draft: prev.draft }));
      return ok;
    } finally {
      setBusy(false);
    }
  };
  const makeLiveRef = useRef(makeLive);
  makeLiveRef.current = makeLive;

  // The pictures chosen here, by slot, with their bytes: an open preview shows one before it is live (kit 1.2).
  const fresh = useRef<Partial<Record<PictureSlot, FreshPicture>>>({});

  // ── Preview: a tab of the shop this pane opened, answered through the kit's handshake ──
  const customerAt = door.customerAddress?.() ?? null;
  const host = useRef<PreviewHost | null>(null);
  const [nonce, setNonce] = useState<string | null>(null);
  useEffect(() => {
    if (customerAt === null || previewHere !== undefined) return undefined;
    const shopOrigin = new URL(customerAt, window.location.href).origin;
    const made = createPreviewHost(PREVIEW_SHAPE, { shopOrigin, values: () => previewOf(live.current.draft, columns, fresh.current), makeLive: () => makeLiveRef.current() });
    host.current = made;
    setNonce(made.issue());
    return () => {
      made.stop();
      host.current = null;
    };
  }, [customerAt, columns, previewHere]);
  // An open preview follows the owner's changes.
  useEffect(() => host.current?.push(), [draft]);

  // ── the pictures: chosen here, uploaded at once, written with "Make it live" ──
  const [uploading, setUploading] = useState<PictureSlot | null>(null);
  const [uploadFailed, setUploadFailed] = useState<PictureSlot | null>(null);
  const fileInputs = { hero: useRef<HTMLInputElement>(null), story: useRef<HTMLInputElement>(null) };
  const choose = async (slot: PictureSlot, file: File | undefined) => {
    if (file === undefined || door.uploadPicture === undefined) return;
    setUploading(slot);
    setUploadFailed(null);
    try {
      const got = await door.uploadPicture(PICTURE_COLUMNS[slot].file, file);
      // Its bytes for a preview, where they are a picture a preview takes (the kit sniffs them again in the tab).
      const bytes = file.size > 0 && file.size <= PREVIEW_PICTURE_MAX ? await file.arrayBuffer() : null;
      const type = bytes === null ? null : pictureTypeOf(bytes);
      if (bytes !== null && type !== null) fresh.current = { ...fresh.current, [slot]: { ref: got.ref, picture: { type, bytes } } };
      else fresh.current = Object.fromEntries(Object.entries(fresh.current).filter(([s]) => s !== slot));
      setState((prev) => ({ ...prev, draft: { ...prev.draft, pictures: { ...prev.draft.pictures, [slot]: { ...prev.draft.pictures[slot], file: got.ref, name: got.name } } } }));
    } catch {
      setUploadFailed(slot);
    } finally {
      setUploading(null);
    }
  };

  if (!columns.has("skin") || !columns.has("home_sections")) {
    return <p className="dk-banner">{t("dskin.update")}</p>;
  }

  const set = (patch: Partial<SkinDraft>) => setState((prev) => ({ ...prev, draft: { ...prev.draft, ...patch } }));
  const changed = changedParts(draft, base);
  const problems = problemsOf(draft);
  const cantSave = hasProblems(problems);
  const held = holdTheme(ownerOf(draft), LOOKS[draft.skin]);
  const shopName = text(settings["shop_name"]) ?? t("app.name");
  const has = (column: string) => columns.has(column);
  const liveName = t(NAME[base.skin]);

  const bad = [
    ...problems.colours.map((p) => t("dskin.badField", { name: t(COLOUR_NAME[p.colour]), theme: p.theme === "light" ? t("dskin.lightLower") : t("dskin.darkLower") })),
    ...(problems.annAddress ? [t("dskin.address")] : []),
    ...(problems.links.length > 0 ? [t("dskin.social")] : []),
  ];
  const barLine = cantSave ? t("dskin.bar.bad", { what: bad.join(", ") }) : changed.length > 0 ? t("dskin.bar.changed", { what: changed.map((part) => t(PART_NAME[part])).join(", "), skin: liveName }) : t("dskin.bar.live", { skin: liveName });
  const BarIcon = cantSave ? CircleAlert : changed.length > 0 ? CircleDot : CircleCheck;
  const faceOptions = (use: "heading" | "text") => LOOKS[draft.skin].faces[use];
  const sampleStack = (use: "heading" | "text") => FACE_CATALOGUE[(use === "heading" ? held.faces.heading : held.faces.text) ?? faceOptions(use)[0]!]!.stack;
  const pageList = pages === "loading" || pages === "failed" ? [] : pages.pages;
  // The announcement's link: one of the shop's pages, a category, a live page, or the one it holds now.
  const linkOptions: [string, string][] = [
    ...LINK_PAGES.map(([to, key]): [string, string] => [to, t(key)]),
    ...categories.map((c): [string, string] => [`category:${String(c["slug"])}`, text(c["name"]) ?? String(c["slug"])]),
    ...pageList.filter((p) => p.state === "live" && p.address !== null).map((p): [string, string] => [`page:${p.address!}`, p.title]),
  ];
  if (draft.annLinkKind !== "" && draft.annLinkKind !== "address" && !linkOptions.some(([to]) => to === draft.annLinkKind)) linkOptions.push([draft.annLinkKind, draft.annLinkKind]);

  return (
    <>
      <div className="sk-bar" data-tone={cantSave ? "danger" : changed.length > 0 ? "warn" : "pos"}>
        <p className="sk-bar-line" id="sk-bar-line" role="status">
          <BarIcon size={17} aria-hidden="true" />
          <span>{barLine}</span>
        </p>
        {previewHere !== undefined ? (
          <button type="button" className="dk-btn" onClick={() => previewHere(previewOf(draft, columns, fresh.current), () => makeLiveRef.current())}>
            <ExternalLink size={15} aria-hidden="true" />
            {t("dskin.preview")}
          </button>
        ) : customerAt !== null && nonce !== null ? (
          // A link, not `noopener`: the tab asks this window, its opener, for the values; the number is spent once.
          <a
            className="dk-btn"
            href={`${customerAt}#look-preview=${nonce}`}
            target="_blank"
            rel="opener"
            onClick={() => {
              // A fresh number for the next tab, once this one is on its way.
              setTimeout(() => setNonce(host.current?.issue() ?? null), 0);
            }}
          >
            <ExternalLink size={15} aria-hidden="true" />
            {t("dskin.preview")}
          </a>
        ) : null}
        <button type="button" className="dk-btn dk-btn--primary" disabled={busy || changed.length === 0 || cantSave} aria-describedby="sk-bar-line" onClick={() => void makeLive()}>
          {t("dskin.make")}
        </button>
      </div>

      {/* ── the skin ── */}
      <Card id="sk-skin-h" title={t("dskin.skin")} icon={<Palette size={18} />}>
        <p className="dk-hint">{t("dskin.skin.hint")}</p>
        <div role="radiogroup" aria-labelledby="sk-skin-h" className="sk-thumbs">
          {SKIN_IDS.map((skin) => (
            <Thumb key={skin} skin={skin} draft={draft} name={shopName} live={skin === base.skin} onPick={() => setState((prev) => ({ ...prev, draft: withSkin(prev.draft, skin) }))} />
          ))}
        </div>
        {pkg === null ? null : (
          <p className="dk-banner sk-package" data-set={pkg.server ? "server" : "shop"}>
            <Package size={16} aria-hidden="true" />
            <span>{t(pkg.server ? "dskin.package.server" : "dskin.package", { skin: t(NAME[draft.skin]), name: pkg.name })}</span>
            {/* Studio › Skins, where the package is chosen: only for someone who may open it (discovery only). */}
            {mayStudio ? (
              <a className="dk-link" href={STUDIO_SKINS} target="_blank" rel="noopener">
                {t("dskin.package.open")}
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            ) : null}
          </p>
        )}
      </Card>

      {/* ── the line under the name ── */}
      {has("tagline") ? (
        <Card id="sk-tag-h" title={t("dskin.tagline")} icon={<Type size={18} />}>
          <div className="dk-field">
            <label htmlFor="sk-tag">{t("dskin.tagline")}</label>
            <input id="sk-tag" className="dk-input" dir="auto" maxLength={MAX.tagline} value={draft.tagline} aria-describedby="sk-tag-hint" onChange={(e) => set({ tagline: e.target.value })} />
            <span id="sk-tag-hint" className="dk-hint">
              {t("dskin.tagline.hint")}
            </span>
          </div>
        </Card>
      ) : null}

      {/* ── the colours ── */}
      {COLOURS.some((c) => has(COLOUR_COLUMNS[c].light)) ? (
        <Card id="sk-col-h" title={t("dskin.colours")} icon={<Palette size={18} />}>
          <p className="dk-hint">{t("dskin.colours.hint")}</p>
          {COLOURS.filter((c) => has(COLOUR_COLUMNS[c].light)).map((colour) => (
            <div key={colour} className="sk-crow" role="group" aria-labelledby={`sk-c-${colour}`}>
              <div>
                <div className="dk-strong" id={`sk-c-${colour}`}>
                  {t(COLOUR_NAME[colour])}
                </div>
                <div className="dk-hint">{t(COLOUR_HELP[colour])}</div>
              </div>
              {(["light", "dark"] as const)
                .filter((theme) => has(COLOUR_COLUMNS[colour][theme]))
                .map((theme) => (
                  <ColourField key={theme} colour={colour} theme={theme} value={draft.colours[colour][theme]} held={held} skin={draft.skin} onChange={(v) => set({ colours: { ...draft.colours, [colour]: { ...draft.colours[colour], [theme]: v } } })} />
                ))}
            </div>
          ))}
        </Card>
      ) : null}

      {/* ── the faces and the corners ── */}
      {has("heading_face") || has("shape") ? (
        <Card id="sk-type-h" title={t("dskin.type")} icon={<Type size={18} />}>
          <p className="dk-hint">{t("dskin.type.hint", { skin: pkg === null ? t(NAME[draft.skin]) : pkg.name })}</p>
          {has("heading_face") && has("text_face") ? (
            <div className="dk-grid2">
              {(["heading", "text"] as const).map((use) => (
                <div key={use} className="dk-field">
                  <label htmlFor={`sk-face-${use}`}>{use === "heading" ? t("dskin.headings") : t("dskin.text")}</label>
                  <select id={`sk-face-${use}`} className="dk-input" value={use === "heading" ? draft.headingFace : draft.textFace} onChange={(e) => set(use === "heading" ? { headingFace: e.target.value } : { textFace: e.target.value })}>
                    <option value="">{t("dskin.faceOwn", { face: faceName(t, faceOptions(use)[0]!) })}</option>
                    {faceOptions(use)
                      .slice(1)
                      .map((face) => (
                        <option key={face} value={face}>
                          {faceName(t, face)}
                        </option>
                      ))}
                  </select>
                  <span className="sk-sample" data-heading={use === "heading" || undefined} style={{ fontFamily: sampleStack(use) }}>
                    {use === "heading" ? t("dskin.sample.heading") : t("dskin.sample.text")}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          {has("shape") ? (
            <fieldset className="dk-fieldset">
              <legend>{t("dskin.corners")}</legend>
              <div className="sk-corners">
                {(["", ...SHAPES] as const).map((shape) => (
                  <label key={shape || "own"} className="sk-corner" data-checked={draft.shape === shape || undefined}>
                    <input type="radio" name="sk-shape" className="sk-radio" checked={draft.shape === shape} onChange={() => set({ shape })} onClick={() => set({ shape })} />
                    <svg className="sk-corner-mark" viewBox="0 0 28 20" aria-hidden="true" focusable="false">
                      <rect x="1" y="1" width="26" height="18" rx={Math.min(9, (shape === "" ? OWN_RADIUS[draft.skin] : RADIUS[shape]!) * 0.9)} />
                    </svg>
                    {shape === "" ? t("dskin.cornersOwn") : t(SHAPE_NAME[shape])}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
        </Card>
      ) : null}

      {/* ── the home page's sections ── */}
      {has("home_sections") ? (
        <Card id="sk-sec-h" title={t("dskin.sections")} icon={<LayoutList size={18} />}>
          <p className="dk-hint">{t("dskin.sections.hint")}</p>
          <ol className="sk-list" aria-labelledby="sk-sec-h">
            {draft.sections.map((row, i) => {
              const name = t(SECTION_NAME[row.section]);
              const idBase = `sk-sec-${row.section}`;
              return (
                <li key={row.section} className="sk-item">
                  <bdi className="dk-fig sk-n" aria-hidden="true">
                    {String(i + 1)}
                  </bdi>
                  <span className="sk-item-words" data-off={!row.shown || undefined}>
                    <span id={`${idBase}-name`} className="dk-strong">
                      {name}
                    </span>
                    <span className="dk-hint">{t(SECTION_HELP[row.section])}</span>
                  </span>
                  <button
                    type="button"
                    id={`${idBase}-up`}
                    className="dk-iconbtn"
                    disabled={i === 0}
                    aria-label={t("dskin.up", { name })}
                    onClick={() => {
                      set({ sections: moved(draft.sections, i, -1) });
                      focusAfter(`${idBase}-up`, `${idBase}-down`);
                    }}
                  >
                    <ArrowUp size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    id={`${idBase}-down`}
                    className="dk-iconbtn"
                    disabled={i === draft.sections.length - 1}
                    aria-label={t("dskin.down", { name })}
                    onClick={() => {
                      set({ sections: moved(draft.sections, i, 1) });
                      focusAfter(`${idBase}-down`, `${idBase}-up`);
                    }}
                  >
                    <ArrowDown size={15} aria-hidden="true" />
                  </button>
                  <Switch on={row.shown} labelledBy={`${idBase}-name`} onChange={(shown) => set({ sections: draft.sections.map((s, j) => (j === i ? { ...s, shown } : s)) })} />
                </li>
              );
            })}
          </ol>
        </Card>
      ) : null}

      {/* ── the home page's pictures ── */}
      {(["hero", "story"] as const)
        .filter((slot) => has(PICTURE_COLUMNS[slot].file))
        .map((slot) => {
          const picture = draft.pictures[slot];
          const id = `sk-pic-${slot}`;
          return (
            <Card key={slot} id={`${id}-h`} title={t(PICTURE_NAME[slot])} icon={<ImageIcon size={18} />}>
              <p className="dk-hint">{t(PICTURE_HINT[slot])}</p>
              <div className="sk-slot">
                <span className="sk-ph" aria-hidden="true">
                  <ImageIcon size={20} />
                </span>
                <span className="sk-slot-words" id={`${id}-state`} role="status">
                  {uploading === slot ? t("dskin.pic.uploading") : picture.file === null ? t("dskin.pic.none") : picture.name !== null ? t("dskin.pic.new", { name: picture.name }) : t("dskin.pic.set")}
                </span>
                {door.uploadPicture === undefined ? null : (
                  <>
                    <input ref={fileInputs[slot]} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => void choose(slot, e.target.files?.[0]).finally(() => (e.target.value = ""))} />
                    <button type="button" className="dk-btn dk-btn--sm" disabled={uploading !== null} aria-describedby={`${id}-state`} onClick={() => fileInputs[slot].current?.click()}>
                      <Upload size={14} aria-hidden="true" />
                      {picture.file === null ? t("dskin.pic.choose") : t("dskin.pic.replace")}
                    </button>
                  </>
                )}
                {picture.file === null ? null : (
                  <button type="button" className="dk-btn dk-btn--sm" aria-describedby={`${id}-state`} onClick={() => set({ pictures: { ...draft.pictures, [slot]: { ...picture, file: null, name: null } } })}>
                    {t("dskin.pic.remove")}
                  </button>
                )}
              </div>
              {uploadFailed === slot ? (
                <p className="dk-err" role="alert">
                  {t("dskin.pic.failed")}
                </p>
              ) : null}
              {has(PICTURE_COLUMNS[slot].alt) && picture.file !== null ? (
                <div className="dk-field">
                  <label htmlFor={`${id}-alt`}>{t("dskin.alt")}</label>
                  <input id={`${id}-alt`} className="dk-input" dir="auto" maxLength={MAX.alt} value={picture.alt} aria-describedby={`${id}-alt-hint`} onChange={(e) => set({ pictures: { ...draft.pictures, [slot]: { ...picture, alt: e.target.value } } })} />
                  <span id={`${id}-alt-hint`} className="dk-hint">
                    {t("dskin.alt.hint")}
                  </span>
                </div>
              ) : null}
            </Card>
          );
        })}

      {/* ── the announcement ── */}
      {has("announcement_text") ? (
        <Card id="sk-ann-h" title={t("dskin.ann")} icon={<Megaphone size={18} />} aside={has("announcement_on") ? <Switch on={draft.annOn} labelledBy="sk-ann-h" onChange={(annOn) => set({ annOn })} /> : undefined}>
          <p className="dk-hint">{t("dskin.ann.hint")}</p>
          <div className="dk-field">
            <label htmlFor="sk-ann-text">{t("dskin.ann.text")}</label>
            <input id="sk-ann-text" className="dk-input" dir="auto" maxLength={MAX.announcementText} value={draft.annText} disabled={!draft.annOn} onChange={(e) => set({ annText: e.target.value })} />
          </div>
          {has("announcement_link") ? (
            <div className="dk-grid2">
              <div className="dk-field">
                <label htmlFor="sk-ann-link">{t("dskin.link")}</label>
                <select id="sk-ann-link" className="dk-input" value={draft.annLinkKind} disabled={!draft.annOn} onChange={(e) => set({ annLinkKind: e.target.value })}>
                  <option value="">{t("dskin.noLink")}</option>
                  {linkOptions.map(([to, label]) => (
                    <option key={to} value={to}>
                      {label}
                    </option>
                  ))}
                  <option value="address">{t("dskin.address.kind")}</option>
                </select>
              </div>
              {draft.annLinkKind === "address" ? (
                <div className="dk-field">
                  <label htmlFor="sk-ann-address">{t("dskin.address")}</label>
                  <input id="sk-ann-address" className="dk-input dk-input--mono" dir="ltr" maxLength={MAX.announcementLink} placeholder="https://" value={draft.annAddress} disabled={!draft.annOn} aria-invalid={problems.annAddress} aria-describedby="sk-ann-address-help" onChange={(e) => set({ annAddress: e.target.value })} />
                  <span id="sk-ann-address-help" className={problems.annAddress ? "dk-err" : "dk-hint"}>
                    {problems.annAddress ? t("dskin.address.bad") : t("dskin.address.help")}
                  </span>
                </div>
              ) : null}
              {draft.annLinkKind !== "" && has("announcement_link_label") ? (
                <div className="dk-field">
                  <label htmlFor="sk-ann-label">{t("dskin.linkWords")}</label>
                  <input id="sk-ann-label" className="dk-input" dir="auto" maxLength={MAX.announcementLabel} value={draft.annLabel} placeholder={t("shop.announcement.more")} disabled={!draft.annOn} aria-describedby="sk-ann-label-hint" onChange={(e) => set({ annLabel: e.target.value })} />
                  <span id="sk-ann-label-hint" className="dk-hint">
                    {t("dskin.linkWords.hint", { more: t("shop.announcement.more") })}
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}
        </Card>
      ) : null}

      {/* ── the footer ── */}
      {has("footer_contact") || has("footer_links") ? (
        <Card id="sk-foot-h" title={t("dskin.footer")} icon={<PanelBottom size={18} />}>
          <p className="dk-hint">{t("dskin.footer.hint")}</p>
          <div className="sk-foot-grid">
            {has("footer_contact") ? (
              <div className="sk-lines" role="group" aria-labelledby="sk-contact-h">
                <span className="dk-strong" id="sk-contact-h">
                  {t("dskin.contact")}
                </span>
                {draft.contact.map((line, i) => (
                  <div key={i} className="sk-rowfield">
                    <input className="dk-input" dir="auto" maxLength={MAX.contactLine} value={line} aria-label={t("dskin.contact.n", { n: String(i + 1) })} onChange={(e) => set({ contact: draft.contact.map((l, j) => (j === i ? e.target.value : l)) })} />
                    <button type="button" className="dk-iconbtn" aria-label={t("dskin.contact.remove", { n: String(i + 1) })} onClick={() => set({ contact: draft.contact.filter((_, j) => j !== i) })}>
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {draft.contact.length < MAX.contactLines ? (
                  <button type="button" className="dk-link sk-add" onClick={() => set({ contact: [...draft.contact, ""] })}>
                    <Plus size={15} aria-hidden="true" />
                    {t("dskin.contact.add")}
                  </button>
                ) : null}
              </div>
            ) : null}
            {has("footer_links") ? (
              <div className="sk-lines" role="group" aria-labelledby="sk-links-h">
                <span className="dk-strong" id="sk-links-h">
                  {t("dskin.social")}
                </span>
                {draft.links.map((link, i) => {
                  const wrong = problems.links.includes(i);
                  return (
                    <div key={i} className="sk-lines">
                      <div className="sk-rowfield">
                        <select className="dk-input sk-network" value={link.network} aria-label={t("dskin.social.network", { n: String(i + 1) })} onChange={(e) => set({ links: draft.links.map((l, j) => (j === i ? { ...l, network: e.target.value } : l)) })}>
                          {[...NETWORKS, ...((NETWORKS as readonly string[]).includes(link.network) ? [] : [link.network])].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                        <input
                          className="dk-input dk-input--mono"
                          dir="ltr"
                          value={link.url}
                          maxLength={MAX.link}
                          placeholder="https://"
                          aria-label={t("dskin.social.address", { n: String(i + 1) })}
                          aria-invalid={wrong}
                          aria-describedby={wrong ? `sk-link-${String(i)}-bad` : undefined}
                          onChange={(e) => set({ links: draft.links.map((l, j) => (j === i ? { ...l, url: e.target.value } : l)) })}
                        />
                        <button type="button" className="dk-iconbtn" aria-label={t("dskin.social.remove", { n: String(i + 1) })} onClick={() => set({ links: draft.links.filter((_, j) => j !== i) })}>
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                      {wrong ? (
                        <span id={`sk-link-${String(i)}-bad`} className="dk-err">
                          {t("dskin.social.bad")}
                        </span>
                      ) : null}
                    </div>
                  );
                })}
                {draft.links.length < MAX.links ? (
                  <button type="button" className="dk-link sk-add" onClick={() => set({ links: [...draft.links, { network: NETWORKS[0], url: "" }] })}>
                    <Plus size={15} aria-hidden="true" />
                    {t("dskin.social.add")}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </Card>
      ) : null}

      {/* ── the Landing pages ── */}
      <Card id="sk-pages-h" title={t("dskin.pages")} icon={<FileText size={18} />}>
        <p className="dk-hint">{t("dskin.pages.hint")}</p>
        {pages === "loading" ? (
          <p className="dk-hint" role="status">
            {t("dskin.pages.loading")}
          </p>
        ) : pages === "failed" ? (
          <p className="dk-err" role="alert">
            {t("dskin.pages.failed")}
          </p>
        ) : pages.addOns.length === 0 ? (
          <p className="dk-hint">{t("dskin.pages.noAddOn")}</p>
        ) : pages.pages.length === 0 ? (
          <p className="dk-hint">{t("dskin.pages.none")}</p>
        ) : (
          <div className="dk-scroll sk-pages">
            <table className="dk-table">
              <thead>
                <tr>
                  <th scope="col">{t("dskin.pages.col.page")}</th>
                  <th scope="col">{t("dskin.pages.col.state")}</th>
                  <th scope="col">
                    <span className="br-sr-only">{t("dskin.pages.col.edit")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pages.pages.map((p) => (
                  <tr key={`${p.addOn}/${p.key}`}>
                    <th scope="row" className="sk-page">
                      <span className="dk-strong">{p.title}</span>
                      {p.address === null ? null : <bdi className="dk-fig sk-page-path" dir="ltr">{`/pages/${p.address}`}</bdi>}
                    </th>
                    <td>
                      <Chip tone={p.state === "live" ? "pos" : "neutral"}>{STATE_NAME[p.state] === undefined ? p.state : t(STATE_NAME[p.state]!)}</Chip>
                    </td>
                    <td>
                      {p.href === null ? null : (
                        <a className="dk-link" href={p.href} target="_top" aria-label={t("dskin.pages.editOne", { title: p.title })}>
                          {t("dskin.pages.edit")}
                          <ExternalLink size={13} aria-hidden="true" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
