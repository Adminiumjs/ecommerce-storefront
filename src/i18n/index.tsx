/**
 * A tiny, dependency-free i18n runtime for this example app.
 *
 * Deliberately not i18next: the app ships as a self-contained demo people
 * clone and read, so a ~200-line context beats a 40 KB dependency. It covers
 * exactly what the app needs — message lookup with `{placeholder}`
 * substitution, a persisted locale, `lang`/`dir` stamping on <html>, and
 * memoized `Intl` formatters for money, numbers and dates.
 *
 * Where a word comes from, first to last:
 *   1. the words people changed in Adminium for this language (`served.ts`,
 *      from Adminium 0.3.99), this side's parts only;
 *   2. the words this app ships in that language (`translations/`);
 *   3. English. A language the server added and nobody wrote a word of reads
 *      English throughout; a key is never shown.
 * The legal kit's lines (`kit-lines.ts`) are the kit's in every language, with
 * the words written on the server in a language the kit does not ship.
 *
 * Plurals: `t()` takes an optional `count`, and a message may carry
 * `|`-separated variants selected through `Intl.PluralRules`, e.g.
 *   "{count} run|{count} runs"                                (en: one|other)
 *   "{count} běh|{count} běhy|{count} běhu|{count} běhů"      (cs: one|few|many|other)
 * One form per plural category of the word's language, in CLDR's order (zero,
 * one, two, few, many, other), the categories being the ones `Intl` names for
 * that language — so any language the server offers writes its own forms, and a
 * word read in English takes English's.
 *
 * Money carries two decimals throughout. A set of twelve coasters at $27.88
 * each is the figure a shopper decides on, so rounding to whole currency
 * anywhere would make the break chips disagree with the basket.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  DEFAULT_LOCALE,
  asTag,
  dirFor,
  isLocaleTag,
  isShippedTag,
  resolveLocale,
  type LocaleTag,
} from "./locales.ts";
import { browserKey, KEYS } from "../browser-keys.ts";
import { isKitLine, kitLine } from "./kit-lines.ts";
import { MESSAGES, type MessageKey } from "./messages/index.ts";
import { changedNow, changedWords, NO_CHANGES, type ChangedWords } from "./served.ts";

/** The language's name in the browser: one per install on a shared host (`../browser-keys.ts`). */
const storageKey = () => browserKey(KEYS.locale);

/** CLDR's plural categories, in the order translators write `|` variants. */
const CLDR_ORDER: readonly Intl.LDMLPluralRule[] = ["zero", "one", "two", "few", "many", "other"];

/** A language's plural categories in CLDR's order, as `Intl` names them; `other` alone for a tag it cannot read. */
export function pluralOrder(tag: string): Intl.LDMLPluralRule[] {
  try {
    const categories = new Intl.PluralRules(tag).resolvedOptions().pluralCategories;
    return CLDR_ORDER.filter((category) => categories.includes(category));
  } catch {
    return ["other"];
  }
}

/** The form of a `|` word for `count`, in the language the word is written in. */
export function pluralForm(raw: string, count: number, tag: string): string {
  const variants = raw.split("|");
  let category: Intl.LDMLPluralRule = "other";
  try {
    category = new Intl.PluralRules(tag).select(count);
  } catch {
    // A tag Intl cannot read has one form.
  }
  const idx = pluralOrder(tag).indexOf(category);
  return variants[idx === -1 ? variants.length - 1 : Math.min(idx, variants.length - 1)]!;
}

/**
 * A word in one language, and the language it is written in (its plural forms are that language's): a legal kit's
 * line through the kit, with the words written on the server for it (`legal`); else the changed word, the shipped
 * one, else English.
 */
export function lookUp(
  key: string,
  tag: LocaleTag,
  changed: Readonly<Record<string, string>>,
  legal: Readonly<Record<string, string>> = {},
): { raw: string; tag: LocaleTag } | null {
  if (isKitLine(key)) return { raw: kitLine(key, tag, legal), tag };
  const edited = changed[key];
  if (edited !== undefined && edited !== "") return { raw: edited, tag };
  const own = isShippedTag(tag) ? (MESSAGES[tag] as Readonly<Record<string, string>>)[key] : undefined;
  if (own !== undefined && own !== "") return { raw: own, tag };
  const english = (MESSAGES[DEFAULT_LOCALE] as Readonly<Record<string, string>>)[key];
  return english === undefined ? null : { raw: english, tag: DEFAULT_LOCALE };
}

export type TFunction = (
  key: MessageKey,
  params?: Record<string, string | number>,
  count?: number,
) => string;

interface I18nValue {
  locale: LocaleTag;
  dir: "ltr" | "rtl";
  setLocale: (t: LocaleTag) => void;
  t: TFunction;
  /**
   * The legal kit's words written in Adminium for this language (by the kit's ids), for `kitSetIn`: empty in the
   * kit's own languages, where its words are locked, and wherever nobody wrote any.
   */
  legal: Readonly<Record<string, string>>;
  /** Currency is a property of the money, not of the reader's language. */
  money: (value: number, currency?: string) => string;
  number: (n: number, opts?: Intl.NumberFormatOptions) => string;
  date: (d: Date | number, opts?: Intl.DateTimeFormatOptions) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

/** The language the page opens in: the reader's last choice, else the browser's best offered match. */
export function initialLocale(): LocaleTag {
  try {
    const stored = asTag(localStorage.getItem(storageKey()));
    if (isLocaleTag(stored)) return stored;
  } catch {
    // Private mode / storage disabled — fall through to the browser's list.
  }
  return resolveLocale(navigator.languages ?? [navigator.language]);
}

/** Reads the changed words of a language (the one the page opens in when none is named), so the first frame already shows them. Never throws. */
export async function preloadChangedWords(tag: LocaleTag = initialLocale()): Promise<void> {
  await changedWords(tag);
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleTag>(initialLocale);
  const dir = dirFor(locale);
  // The changed words, kept with the language they are for: a switch never shows another language's.
  const [changed, setChanged] = useState<{ tag: LocaleTag; words: ChangedWords }>(() => ({ tag: locale, words: changedNow(locale) ?? NO_CHANGES }));

  useEffect(() => {
    let live = true;
    void changedWords(locale).then((words) => {
      if (live) setChanged((was) => (was.tag === locale && was.words === words ? was : { tag: locale, words }));
    });
    return () => {
      live = false;
    };
  }, [locale]);

  // Stamp <html> so CSS logical properties resolve and screen readers announce
  // the right language. This is the single switch that turns RTL on.
  useEffect(() => {
    const el = document.documentElement;
    el.setAttribute("lang", locale);
    el.setAttribute("dir", dir);
  }, [locale, dir]);

  const setLocale = useCallback((next: LocaleTag) => {
    setLocaleState(next);
    try {
      localStorage.setItem(storageKey(), next);
    } catch {
      // Not being able to remember the choice is not a reason to refuse it.
    }
  }, []);

  const value = useMemo<I18nValue>(() => {
    const words = changed.tag === locale ? changed.words : NO_CHANGES;
    const nf = new Intl.NumberFormat(locale);

    const t: TFunction = (key, params, count) => {
      const found = lookUp(key, locale, words.screens, words.legal);
      // Every key is typed off the English, so `found` is never null for one; a key built at run time that names no
      // word says nothing rather than show itself.
      let raw = found?.raw ?? "";

      if (count !== undefined && found !== null && raw.includes("|")) raw = pluralForm(raw, count, found.tag);

      const all = count === undefined ? params : { count, ...params };
      if (!all) return raw;
      /*
       * A NUMBER SUBSTITUTED INTO COPY IS FORMATTED, NEVER `String()`d.
       *
       * This is the one line that decides whether Arabic reads ٣ or 3. Every
       * `t("…", { days: 3 })` in the app used to land a Latin numeral in the
       * middle of Arabic-Indic prices on the same screen — the shop tile said
       * "جاهزة خلال 3 أيام" beside "٢٤٫٠٠ US$" — and so did every `{count}` on
       * every plural in the bundle, because `count` is passed in as a number by
       * definition. Fixing it at each call site would have fixed the call sites
       * somebody remembered; fixing it here fixes the ones nobody has written
       * yet. A caller that has already formatted its value passes a STRING and
       * is left alone, which is what makes money and percentages still work.
       */
      return raw.replace(/\{(\w+)\}/g, (m: string, name: string) => {
        if (!(name in all)) return m;
        const value = all[name as keyof typeof all];
        return typeof value === "number" ? nf.format(value) : String(value);
      });
    };

    return {
      locale,
      dir,
      setLocale,
      t,
      legal: words.legal,
      money: (v, currency = "USD") =>
        new Intl.NumberFormat(locale, {
          style: "currency",
          currency,
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(v),
      number: (n, opts) =>
        opts ? new Intl.NumberFormat(locale, opts).format(n) : nf.format(n),
      date: (d, opts) => new Intl.DateTimeFormat(locale, opts).format(d),
    };
  }, [locale, dir, setLocale, changed]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (ctx === null) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}

/** Shorthand for the common case. */
export function useT(): TFunction {
  return useI18n().t;
}

export { LOCALES, LOCALE_TAGS, DEFAULT_LOCALE, nativeName, offeredTags, type LocaleTag, type ShippedTag } from "./locales.ts";
export type { MessageKey } from "./messages/index.ts";
