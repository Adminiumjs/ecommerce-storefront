/**
 * The shopper's own two choices, kept in this browser: the shop's language
 * and whether it is drawn light, dark, or as the device says. Both sit in the
 * footer's last row: the language a plain labelled menu (left out in a shop
 * with one language), the theme three labelled buttons, the chosen one
 * pressed, so a reader meets each once and a keyboard works them as any
 * other button or menu.
 */
import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useId, useState, useSyncExternalStore } from "react";

import { browserKey, KEYS } from "../browser-keys.ts";
import { LOCALES, LOCALE_TAGS, useI18n, type LocaleTag } from "../i18n/index.tsx";
import { useShop } from "./store.ts";

export type ThemeChoice = "system" | "light" | "dark";

/** The theme's name in the browser: one per install on a shared host (`../browser-keys.ts`). */
const themeKey = () => browserKey(KEYS.theme);

/** The saved choice, or the device's when none is saved or storage is shut. */
export function savedTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(themeKey());
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

/** Draw the page as chosen: an explicit theme overrides the device; "system" leaves it to the device. */
export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", choice);
}

function saveTheme(choice: ThemeChoice): void {
  try {
    if (choice === "system") localStorage.removeItem(themeKey());
    else localStorage.setItem(themeKey(), choice);
  } catch {
    // storage shut (a private window): the choice holds for this visit only
  }
}

/**
 * Whether shoppers may choose the language: not in a shop that set its one
 * language in Settings, and not before the settings say (so a one-language
 * shop never shows the menu for a moment).
 */
export function useLanguageChoice(): boolean {
  return useShop((s) => languageChoice(s.base));
}

export function languageChoice(base: { settings: { shopLanguage: string | null } } | null): boolean {
  return base !== null && base.settings.shopLanguage === null;
}

export function LanguagePicker() {
  const { t, locale, setLocale } = useI18n();
  const choice = useLanguageChoice();
  if (!choice) return null;
  return (
    <label className="nl-pref">
      <span className="nl-pref-label">{t("shop.footer.language")}</span>
      <select className="nl-pref-select" value={locale} onChange={(e) => setLocale(e.target.value as LocaleTag)}>
        {LOCALE_TAGS.map((tag) => (
          <option key={tag} value={tag} lang={LOCALES[tag].tag}>
            {LOCALES[tag].native}
          </option>
        ))}
      </select>
    </label>
  );
}

const THEMES: { value: ThemeChoice; icon: typeof Monitor; key: "shop.theme.system" | "shop.theme.light" | "shop.theme.dark" }[] = [
  { value: "system", icon: Monitor, key: "shop.theme.system" },
  { value: "light", icon: Sun, key: "shop.theme.light" },
  { value: "dark", icon: Moon, key: "shop.theme.dark" },
];

/** Light, dark or as the device says: three buttons side by side, the chosen one pressed. */
export function ThemePicker() {
  const { t } = useI18n();
  const id = useId();
  const [choice, setChoice] = useState<ThemeChoice>(savedTheme);
  useEffect(() => applyTheme(choice), [choice]);
  return (
    <div className="nl-pref">
      {/* The buttons say what they do: their group's name is for a screen reader only. */}
      <span id={id} className="nl-sr">
        {t("shop.footer.theme")}
      </span>
      <div role="group" aria-labelledby={id} className="nl-seg">
        {THEMES.map(({ value, icon: Icon, key }) => (
          <button
            key={value}
            type="button"
            className="nl-seg-btn"
            aria-pressed={choice === value}
            onClick={() => {
              saveTheme(value);
              setChoice(value);
            }}
          >
            <Icon size={15} aria-hidden="true" />
            {t(key)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The look the page is drawn in now: the shopper's choice, or the device's while the choice is "System". */
export type Look = "light" | "dark";

function lookNow(): Look {
  if (typeof document === "undefined") return "light";
  const chosen = document.documentElement.getAttribute("data-theme");
  if (chosen === "light" || chosen === "dark") return chosen;
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function watchLook(changed: () => void): () => void {
  const attr = typeof MutationObserver === "function" ? new MutationObserver(changed) : null;
  attr?.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  media?.addEventListener?.("change", changed);
  return () => {
    attr?.disconnect();
    media?.removeEventListener?.("change", changed);
  };
}

/** The look the page is drawn in, kept current as the shopper or the device changes it (skin contract 1.2's `theme`). */
export function useLook(): Look {
  return useSyncExternalStore(watchLook, lookNow, () => "light");
}
