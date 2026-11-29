/**
 * A tiny, dependency-free i18n runtime for this example app.
 *
 * Deliberately not i18next: the app ships as a self-contained demo people
 * clone and read, so a ~120-line context beats a 40 KB dependency. It covers
 * exactly what the app needs — message lookup with `{placeholder}`
 * substitution, a persisted locale, `lang`/`dir` stamping on <html>, and
 * memoized `Intl` formatters for money, numbers and dates.
 *
 * Plurals: `t()` takes an optional `count`, and a message may carry
 * `|`-separated variants selected through `Intl.PluralRules`, e.g.
 *   "{count} run|{count} runs"                          (en: one|other)
 *   "{count} běh|{count} běhy|{count} běhů"              (cs: one|few|other)
 * The variant order is the locale's own CLDR category order, declared per
 * locale in `PLURAL_ORDER` so a translator never has to guess.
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
  LOCALES,
  dirFor,
  isLocaleTag,
  resolveLocale,
  type LocaleTag,
} from "./locales.ts";
import { browserKey, KEYS } from "../browser-keys.ts";
import { MESSAGES, type MessageKey } from "./messages/index.ts";

/** The language's name in the browser: one per install on a shared host (`../browser-keys.ts`). */
const storageKey = () => browserKey(KEYS.locale);

/** CLDR cardinal categories, in the order translators write `|` variants. */
const PLURAL_ORDER: Record<LocaleTag, Intl.LDMLPluralRule[]> = {
  "en-US": ["one", "other"],
  "de-DE": ["one", "other"],
  "fr-FR": ["one", "other"],
  "da-DK": ["one", "other"],
  "cs-CZ": ["one", "few", "other"],
  "zh-CN": ["other"],
  "zh-TW": ["other"],
  "ar-EG": ["zero", "one", "two", "few", "many", "other"],
};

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
  /** Currency is a property of the money, not of the reader's language. */
  money: (value: number, currency?: string) => string;
  number: (n: number, opts?: Intl.NumberFormatOptions) => string;
  date: (d: Date | number, opts?: Intl.DateTimeFormatOptions) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

function initialLocale(): LocaleTag {
  try {
    const stored = localStorage.getItem(storageKey());
    if (isLocaleTag(stored)) return stored;
  } catch {
    // Private mode / storage disabled — fall through to the browser's list.
  }
  return resolveLocale(navigator.languages ?? [navigator.language]);
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleTag>(initialLocale);
  const dir = dirFor(locale);

  // Stamp <html> so CSS logical properties resolve and screen readers announce
  // the right language. This is the single switch that turns RTL on.
  useEffect(() => {
    const el = document.documentElement;
    el.setAttribute("lang", LOCALES[locale].tag);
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
    const bundle = MESSAGES[locale];
    const fallback = MESSAGES[DEFAULT_LOCALE];
    const pr = new Intl.PluralRules(locale);
    const nf = new Intl.NumberFormat(locale);

    const t: TFunction = (key, params, count) => {
      let raw = bundle[key] ?? fallback[key] ?? key;

      if (count !== undefined && raw.includes("|")) {
        const variants = raw.split("|");
        const order = PLURAL_ORDER[locale];
        const idx = order.indexOf(pr.select(count));
        raw =
          variants[
            idx === -1 ? variants.length - 1 : Math.min(idx, variants.length - 1)
          ];
      }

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
  }, [locale, dir, setLocale]);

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

export { LOCALES, LOCALE_TAGS, DEFAULT_LOCALE, type LocaleTag } from "./locales.ts";
export type { MessageKey } from "./messages/index.ts";
