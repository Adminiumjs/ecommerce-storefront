/**
 * The person's own two choices on the desk: its language and whether it is
 * drawn light, dark, or as the device says. Both open from one button in the
 * top bar, on every width (a phone at a market stall too), and both are kept
 * in the person's Adminium account, so the dashboard and every app's screens
 * open the same way next time. Where the account cannot keep them (the demo,
 * or a refusal), the choice still holds in this browser.
 *
 * The desk opens in what Adminium says of the person (the staff config's
 * `locale` and `theme`); inside the dashboard, the dashboard's own word wins,
 * as it always did.
 */
import { Monitor, Moon, SlidersHorizontal, Sun } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { browserKey, KEYS } from "../browser-keys.ts";
import { LOCALES, LOCALE_TAGS, useI18n, type LocaleTag } from "../i18n/index.tsx";
import { useEnv } from "./env.tsx";
import { useDesk } from "./store.ts";

export type ThemeChoice = "system" | "light" | "dark";

const themeKey = () => browserKey(KEYS.theme);

/** The desk's own last choice in this browser; "system" when none is kept. */
export function savedTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(themeKey());
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function keepTheme(choice: ThemeChoice): void {
  try {
    if (choice === "system") localStorage.removeItem(themeKey());
    else localStorage.setItem(themeKey(), choice);
  } catch {
    // storage shut (a private window): the choice holds for this visit only
  }
}

/** Draw the desk as chosen: "system" leaves it to the device. */
export function setTheme(choice: ThemeChoice): void {
  keepTheme(choice);
  useDesk.setState({ theme: choice === "system" ? null : choice });
}

const THEMES: { value: ThemeChoice; icon: typeof Monitor; key: "shop.theme.system" | "shop.theme.light" | "shop.theme.dark" }[] = [
  { value: "system", icon: Monitor, key: "shop.theme.system" },
  { value: "light", icon: Sun, key: "shop.theme.light" },
  { value: "dark", icon: Moon, key: "shop.theme.dark" },
];

/** The top bar's button and the small panel it opens. Escape or a click outside closes it. */
export function DeskPrefs() {
  const { t, locale, setLocale } = useI18n();
  const { door } = useEnv();
  const theme = useDesk((s) => s.theme);
  const choice: ThemeChoice = theme ?? "system";
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const themeLabel = useId();

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (box.current !== null && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  // Kept in the account; a refusal leaves the choice in this browser and says nothing (it is no one else's business).
  const keep = (prefs: { locale?: string; theme?: ThemeChoice }) => void door.savePrefs?.(prefs).catch(() => undefined);

  return (
    <div className="dk-prefs" ref={box}>
      <button
        ref={button}
        type="button"
        className="dk-iconbtn"
        aria-label={t("desk.prefs")}
        title={t("desk.prefs")}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(!open)}
      >
        <SlidersHorizontal size={17} aria-hidden="true" />
      </button>
      {open && (
        <div id={panelId} className="dk-prefs-panel" role="group" aria-label={t("desk.prefs")}>
          <label className="dk-field">
            <span className="dk-prefs-label">{t("shop.footer.language")}</span>
            <select
              className="dk-input"
              value={locale}
              onChange={(e) => {
                const next = e.target.value as LocaleTag;
                setLocale(next);
                keep({ locale: next });
              }}
            >
              {LOCALE_TAGS.map((tag) => (
                <option key={tag} value={tag} lang={LOCALES[tag].tag}>
                  {LOCALES[tag].native}
                </option>
              ))}
            </select>
          </label>
          <div className="dk-field">
            <span id={themeLabel} className="dk-prefs-label">
              {t("shop.footer.theme")}
            </span>
            <div role="group" aria-labelledby={themeLabel} className="dk-prefs-seg">
              {THEMES.map(({ value, icon: Icon, key }) => (
                <button
                  key={value}
                  type="button"
                  className="dk-prefs-seg-btn"
                  aria-pressed={choice === value}
                  onClick={() => {
                    setTheme(value);
                    keep({ theme: value });
                  }}
                >
                  <Icon size={15} aria-hidden="true" />
                  {t(key)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
