/**
 * A product's pictures on the desk: each one shown, in the shop's order, with
 * what it shows and its colour; added, replaced, moved earlier or later and
 * taken away here. Somebody whose role opens only the desk (the manager) has
 * no console to do it in, so the desk is where it is done.
 *
 * A picture's bytes are read with the person's own session (`pictureSrc`):
 * a draft product's pictures are not the shop's to serve. An upload goes to
 * the pictures table's `picture` column, which takes PNG, JPEG or WebP of up
 * to 5 MB; a file it would refuse is turned away here first, by name.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImageIcon, RefreshCw, Trash2, Upload } from "lucide-react";

import { useData, useEnv, useRun } from "../env.tsx";
import { Sheet } from "../ui.tsx";
import { num, same, text, type Row } from "../wire.ts";
import { useT } from "../../i18n/index.tsx";

/** What the pictures column takes (its `file` rule): the same answer before the upload as after. */
const TYPES = ["image/png", "image/jpeg", "image/webp"];
const MOST_BYTES = 5 * 1024 * 1024;
const ALT_MOST = 140;
export const fits = (file: File): boolean => TYPES.includes(file.type) && file.size > 0 && file.size <= MOST_BYTES;

/** A product's pictures in the shop's order: by place, then as they were added. */
export const picturesOf = (all: readonly Row[], product: Row): Row[] =>
  all
    .filter((p) => same(p["product_id"], product.id))
    .slice()
    .sort((a, b) => (num(a["position"]) ?? 0) - (num(b["position"]) ?? 0) || (num(a.id) ?? 0) - (num(b.id) ?? 0));

export function ProductPictures({ product, colours, canEdit }: { product: Row; colours: Row[]; canEdit: boolean }) {
  const t = useT();
  const data = useData();
  const { busy, run } = useRun();
  const pics = picturesOf(data.pictures, product);
  const productName = text(product["name"]) ?? "";
  const adding = useRef<HTMLInputElement>(null);
  const replacing = useRef<HTMLInputElement>(null);
  const [replaceFor, setReplaceFor] = useState<Row | null>(null);
  const [uploading, setUploading] = useState(false);
  const [refused, setRefused] = useState<string[]>([]);
  const [shown, setShown] = useState<Row | null>(null);
  const [removing, setRemoving] = useState<Row | null>(null);
  const working = busy || uploading;

  const add = (files: File[]) => {
    const good = files.filter(fits);
    setRefused(files.filter((f) => !fits(f)).map((f) => f.name));
    if (good.length === 0) return;
    setUploading(true);
    void run(async (d) => {
      let place = Math.max(0, ...pics.map((p) => num(p["position"]) ?? 0));
      let made = 0;
      try {
        for (const file of good) {
          const up = await d.uploadProductPicture(file);
          place += 1;
          await d.createPicture({ product_id: product.id, colour_id: null, picture: up.ref, alt: productName.slice(0, ALT_MOST) || file.name.slice(0, ALT_MOST), position: place });
          made += 1;
        }
      } finally {
        setUploading(false);
      }
      return t("dpic.added", { count: made }, made);
    });
  };

  const replace = (picture: Row, file: File) => {
    if (!fits(file)) {
      setRefused([file.name]);
      return;
    }
    setRefused([]);
    setUploading(true);
    void run(async (d) => {
      try {
        const up = await d.uploadProductPicture(file);
        await d.savePicture(picture, { picture: up.ref });
      } finally {
        setUploading(false);
      }
      return t("dpic.replaced");
    });
  };

  /** One picture a place earlier or later; every place written again as 1, 2, 3… where it changed. */
  const move = (index: number, by: -1 | 1) => {
    const to = index + by;
    if (to < 0 || to >= pics.length) return;
    const order = pics.slice();
    [order[index], order[to]] = [order[to]!, order[index]!];
    void run(async (d) => {
      for (const [i, p] of order.entries()) if (num(p["position"]) !== i + 1) await d.savePicture(p, { position: i + 1 });
      return null;
    });
  };

  return (
    <section className="dk-card" aria-labelledby="pd-pics">
      <h2 id="pd-pics" className="dk-card-title dk-card-head">
        {t("desk.prod.pictures")}
      </h2>
      {canEdit && (
        <p id="pd-pics-rule" className="dk-hint">
          {t("dpic.rule")}
        </p>
      )}
      {pics.length === 0 ? (
        <div className="dk-pic-box">
          <ImageIcon size={22} aria-hidden="true" />
          <span>{t("dpic.none")}</span>
        </div>
      ) : (
        <ol className="dk-pics dk-pics--edit">
          {pics.map((p, i) => (
            <PictureCard
              key={String(p.id)}
              picture={p}
              index={i}
              count={pics.length}
              colours={colours}
              canEdit={canEdit}
              working={working}
              onShow={() => setShown(p)}
              onMove={(by) => move(i, by)}
              onReplace={() => {
                setReplaceFor(p);
                replacing.current?.click();
              }}
              onRemove={() => setRemoving(p)}
            />
          ))}
        </ol>
      )}
      {refused.length > 0 && (
        <div className="dk-err" role="alert">
          {refused.map((name) => (
            <div key={name}>{t("dpic.badFile", { name })}</div>
          ))}
        </div>
      )}
      {canEdit && (
        <div className="dk-pics-foot">
          <button type="button" className="dk-btn dk-btn--sm" disabled={working} aria-describedby="pd-pics-rule" onClick={() => adding.current?.click()}>
            <Upload size={14} aria-hidden="true" />
            {uploading ? t("dpic.uploading") : t("dpic.add")}
          </button>
          <input
            ref={adding}
            type="file"
            accept={TYPES.join(",")}
            multiple
            hidden
            data-testid="pd-pics-add"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (files.length > 0) add(files);
            }}
          />
          <input
            ref={replacing}
            type="file"
            accept={TYPES.join(",")}
            hidden
            data-testid="pd-pics-replace"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file !== undefined && replaceFor !== null) replace(replaceFor, file);
              setReplaceFor(null);
            }}
          />
        </div>
      )}
      {shown !== null && <LargePicture picture={shown} onClose={() => setShown(null)} />}
      {removing !== null && (
        <Sheet labelledBy="pic-rm-h" describedBy="pic-rm-body" alert onClose={() => setRemoving(null)}>
          <h2 id="pic-rm-h" className="dk-sheet-title">
            {t("dpic.removeTitle")}
          </h2>
          <div className="dk-pic-large dk-pic-large--small">
            <Picture value={text(removing["picture"])} alt={text(removing["alt"]) ?? ""} />
          </div>
          <p id="pic-rm-body">{t("dpic.removeBody", { product: productName })}</p>
          <div className="dk-sheet-foot">
            <button type="button" className="dk-btn" onClick={() => setRemoving(null)}>
              {t("dpic.keep")}
            </button>
            <button
              type="button"
              className="dk-btn dk-btn--danger-solid"
              disabled={busy}
              onClick={() => {
                const gone = removing;
                setRemoving(null);
                void run(async (d) => {
                  await d.removePicture(gone);
                  return t("dpic.removed");
                });
              }}
            >
              <Trash2 size={14} aria-hidden="true" />
              {t("dpic.removeConfirm")}
            </button>
          </div>
        </Sheet>
      )}
    </section>
  );
}

function PictureCard(props: {
  picture: Row;
  index: number;
  count: number;
  colours: Row[];
  canEdit: boolean;
  working: boolean;
  onShow: () => void;
  onMove: (by: -1 | 1) => void;
  onReplace: () => void;
  onRemove: () => void;
}) {
  const { picture, index, count, colours, canEdit, working } = props;
  const t = useT();
  const { run } = useRun();
  const saved = text(picture["alt"]) ?? "";
  const [alt, setAlt] = useState(saved);
  const [altMissing, setAltMissing] = useState(false);
  useEffect(() => setAlt(saved), [saved]);
  const id = `pic-${String(picture.id)}`;
  const label = index === 0 ? t("dpic.first") : t("dpic.nth", { n: index + 1 });
  const colourId = picture["colour_id"] === null || picture["colour_id"] === undefined ? "" : String(picture["colour_id"]);

  const saveAlt = () => {
    const words = alt.trim();
    if (words === saved) return setAltMissing(false);
    if (words === "") return setAltMissing(true);
    setAltMissing(false);
    void run(async (d) => {
      await d.savePicture(picture, { alt: words });
      return t("dpic.saved");
    });
  };

  return (
    <li className="dk-pic" aria-labelledby={`${id}-n`}>
      <div className="dk-pic-head">
        <span id={`${id}-n`}>{label}</span>
      </div>
      <button type="button" className="dk-pic-thumb" aria-label={t("dpic.open", { what: saved === "" ? label : `${label}: ${saved}` })} onClick={props.onShow}>
        <Picture value={text(picture["picture"])} alt="" />
      </button>
      {canEdit ? (
        <>
          <div className="dk-field">
            <label htmlFor={`${id}-alt`}>{t("dpic.alt")}</label>
            <input
              id={`${id}-alt`}
              className="dk-input"
              maxLength={ALT_MOST}
              value={alt}
              aria-invalid={altMissing}
              aria-describedby={altMissing ? `${id}-alt-err` : undefined}
              onChange={(e) => setAlt(e.target.value)}
              onBlur={saveAlt}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  saveAlt();
                }
              }}
            />
            {altMissing && (
              <div id={`${id}-alt-err`} className="dk-err" role="alert">
                {t("dpic.altNeeded")}
              </div>
            )}
          </div>
          {colours.length > 0 && (
            <div className="dk-field">
              <label htmlFor={`${id}-col`}>{t("dpic.colour")}</label>
              <select
                id={`${id}-col`}
                className="dk-input"
                value={colourId}
                disabled={working}
                onChange={(e) => {
                  const to = e.target.value === "" ? null : (colours.find((c) => String(c.id) === e.target.value)?.id ?? null);
                  void run(async (d) => {
                    await d.savePicture(picture, { colour_id: to });
                    return t("dpic.saved");
                  });
                }}
              >
                <option value="">{t("dpic.allColours")}</option>
                {colours.map((c) => (
                  <option key={String(c.id)} value={String(c.id)}>
                    {text(c["label"])}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="dk-pic-tools">
            <button type="button" className="dk-iconbtn" disabled={working || index === 0} aria-label={`${t("dpic.earlier")}: ${label}`} title={t("dpic.earlier")} onClick={() => props.onMove(-1)}>
              <ArrowLeft size={15} aria-hidden="true" className="dk-flip" />
            </button>
            <button type="button" className="dk-iconbtn" disabled={working || index === count - 1} aria-label={`${t("dpic.later")}: ${label}`} title={t("dpic.later")} onClick={() => props.onMove(1)}>
              <ArrowRight size={15} aria-hidden="true" className="dk-flip" />
            </button>
            <button type="button" className="dk-btn dk-btn--sm" disabled={working} aria-label={`${t("dpic.replace")}: ${label}`} onClick={props.onReplace}>
              <RefreshCw size={13} aria-hidden="true" />
              {t("dpic.replace")}
            </button>
            <button type="button" className="dk-btn dk-btn--sm dk-btn--danger" disabled={working} aria-label={`${t("dpic.remove")}: ${label}`} onClick={props.onRemove}>
              <Trash2 size={13} aria-hidden="true" />
              {t("dpic.remove")}
            </button>
          </div>
        </>
      ) : (
        <div className="dk-hint">{saved}</div>
      )}
    </li>
  );
}

/** The picture a column's value names, read with the person's session; a plain box while it loads or when it can't be read. */
function Picture({ value, alt }: { value: string | null; alt: string }) {
  const t = useT();
  const { door } = useEnv();
  const [src, setSrc] = useState<string | null | undefined>(value === null ? null : undefined);
  useEffect(() => {
    if (value === null) {
      setSrc(null);
      return;
    }
    let live = true;
    setSrc(undefined);
    door
      .pictureSrc(value)
      .then((got) => live && setSrc(got))
      .catch(() => live && setSrc(null));
    return () => {
      live = false;
    };
  }, [door, value]);
  if (src === undefined) return <span className="dk-pic-img dk-pic-img--wait" aria-hidden="true" />;
  if (src === null)
    return (
      <span className="dk-pic-img dk-pic-img--none">
        <ImageIcon size={20} aria-hidden="true" />
        <span>{t("dpic.unreadable")}</span>
      </span>
    );
  return <img className="dk-pic-img" src={src} alt={alt} loading="lazy" decoding="async" />;
}

function LargePicture({ picture, onClose }: { picture: Row; onClose: () => void }) {
  const t = useT();
  const alt = text(picture["alt"]) ?? "";
  return (
    <Sheet labelledBy="pic-big-h" wide onClose={onClose}>
      <h2 id="pic-big-h" className="dk-sheet-title">
        {alt}
      </h2>
      <div className="dk-pic-large">
        <Picture value={text(picture["picture"])} alt={alt} />
      </div>
      <div className="dk-sheet-foot">
        <button type="button" className="dk-btn" onClick={onClose}>
          {t("dpic.close")}
        </button>
      </div>
    </Sheet>
  );
}
