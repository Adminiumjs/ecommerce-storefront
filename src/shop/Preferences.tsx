/**
 * The shopper's own two choices, kept in this browser: the shop's language
 * and whether it is drawn light, dark, or as the device says. Both sit in the
 * footer's last row, each a plain labelled menu, so a reader meets them once
 * and a keyboard or screen reader works them as any other menu.
 */
import { useEffect, useState } from "react";

import { browserKey, KEYS } from "../browser-keys.ts";
import { LOCALES, LOCALE_TAGS, useI18n, type LocaleTag } from "../i18n/index.tsx";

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

export function LanguagePicker() {
  const { t, locale, setLocale } = useI18n();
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

export function ThemePicker() {
  const { t } = useI18n();
  const [choice, setChoice] = useState<ThemeChoice>(savedTheme);
  useEffect(() => applyTheme(choice), [choice]);
  return (
    <label className="nl-pref">
      <span className="nl-pref-label">{t("shop.footer.theme")}</span>
      <select
        className="nl-pref-select"
        value={choice}
        onChange={(e) => {
          const next = e.target.value as ThemeChoice;
          saveTheme(next);
          setChoice(next);
        }}
      >
        <option value="system">{t("shop.theme.system")}</option>
        <option value="light">{t("shop.theme.light")}</option>
        <option value="dark">{t("shop.theme.dark")}</option>
      </select>
    </label>
  );
}
