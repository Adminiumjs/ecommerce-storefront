/**
 * The desk's side of the reviews module's staff parts: their words in the desk's own, and the desk's look for them.
 */
import { useCallback } from "react";

import { useT, type MessageKey } from "../i18n/index.tsx";
import type { RvParts, RvStaffKey, RvStaffWords } from "../reviews-module/index.ts";

/** Each of the staff parts' words, by the desk's key for it. */
export const RV_STAFF_WORDS: Record<RvStaffKey, MessageKey> = {
  "mode.label": "desk.rv.mode.label",
  "mode.check": "desk.rv.mode.check",
  "mode.checkHint": "desk.rv.mode.checkHint",
  "mode.hold": "desk.rv.mode.hold",
  "mode.holdHint": "desk.rv.mode.holdHint",
  "mode.open": "desk.rv.mode.open",
  "mode.openHint": "desk.rv.mode.openHint",
  "mode.applies": "desk.rv.mode.applies",
  "note.title": "desk.rv.note.title",
  "note.body": "desk.rv.note.body",
  "note.switch": "desk.rv.note.switch",
  "note.keep": "desk.rv.note.keep",
  "held.held": "desk.rv.held.held",
  "held.advice": "desk.rv.held.advice",
  "held.siteOff": "desk.rv.takenPrivate",
  "held.notAllowed": "desk.rv.held.notAllowed",
  "held.abuse": "desk.rv.held.abuse",
  "held.webAddress": "desk.rv.held.webAddress",
  "held.phone": "desk.rv.held.phone",
  "held.copied": "desk.rv.held.copied",
  "held.shouting": "desk.rv.held.shouting",
  "held.nameAbuse": "desk.rv.held.nameAbuse",
  "delete.open": "desk.rv.delete",
  "delete.title": "desk.del.title",
  "delete.why": "desk.del.why",
  "delete.cantUndo": "desk.del.cantUndo",
  "delete.err": "desk.hide.err",
  "delete.confirm": "desk.del.confirm",
  "delete.cancel": "desk.cancel",
  "reason.abusive": "desk.rv.reason.abusive",
  "reason.namesSomeone": "desk.rv.reason.namesSomeone",
  "reason.notAboutUs": "desk.rv.reason.notAboutUs",
  "reason.looksFake": "desk.rv.reason.looksFake",
  "reason.authorAsked": "desk.rv.reason.authorAsked",
};

export function useRvSay(): RvStaffWords {
  const t = useT();
  return useCallback<RvStaffWords>((key, vars, count) => t(RV_STAFF_WORDS[key], vars as Record<string, string | number> | undefined, count), [t]);
}

/** The desk's own classes for the staff parts. */
export const DESK_PARTS: RvParts = {
  button: "dk-btn dk-btn--sm",
  primary: "dk-btn--primary",
  danger: "dk-btn--danger-solid",
  note: "dk-banner",
  warn: "dk-banner dk-banner--warn",
  hint: "dk-hint",
  strong: "dk-strong",
  fieldset: "dk-fieldset",
  check: "dk-check",
  error: "dk-err",
  buttons: "dk-moves",
};

/** In a sheet: its title and its foot, the buttons at full size. */
export const SHEET_PARTS: RvParts = { ...DESK_PARTS, button: "dk-btn", title: "dk-sheet-title", buttons: "dk-sheet-foot" };
