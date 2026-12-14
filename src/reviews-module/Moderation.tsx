/**
 * The staff parts of the reviews module, the same in every app: how new reviews go out (the mode), the one-time note
 * an updated install shows, why a review waits, and Delete with a reason.
 *
 * They draw with the app's own look: each element takes the app's class for it (`RvParts`) beside its own `rv-st-`
 * class, which only lays it out. The app keeps the setting (a choice column of its settings: `check`, `hold`,
 * `open`), saves it its own way, and decides who sees Delete (the Super Admin and the Admin; the engine refuses
 * anyone else).
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { RV_MODES, RV_REASONS, type RvHold, type RvHoldCode, type RvMode, type RvParts, type RvReason, type RvStaffKey, type RvStaffWords } from "./types.ts";

const cx = (...names: (string | undefined | false)[]): string => names.filter((n) => typeof n === "string" && n !== "").join(" ");

const MODE_WORDS: Record<RvMode, [RvStaffKey, RvStaffKey]> = {
  check: ["mode.check", "mode.checkHint"],
  hold: ["mode.hold", "mode.holdHint"],
  open: ["mode.open", "mode.openHint"],
};

/** Each reason's word, in the order of the fixed list. */
export const RV_REASON_WORDS: Record<RvReason, RvStaffKey> = {
  abusive: "reason.abusive",
  "names-someone": "reason.namesSomeone",
  "not-about-us": "reason.notAboutUs",
  "looks-fake": "reason.looksFake",
  "author-asked": "reason.authorAsked",
};

const CODE_WORDS: Record<RvHoldCode, RvStaffKey> = {
  abuse: "held.abuse",
  "web-address": "held.webAddress",
  phone: "held.phone",
  copied: "held.copied",
  shouting: "held.shouting",
  "name-abuse": "held.nameAbuse",
};

/** Words joined as the language joins a list ("a phone number and shouting"). */
const listOf = (locale: string, items: string[]): string => {
  try {
    return new Intl.ListFormat(locale, { type: "conjunction" }).format(items);
  } catch {
    return items.join(", ");
  }
};

export interface RvModeChoiceProps {
  value: RvMode;
  onChange: (mode: RvMode) => void;
  say: RvStaffWords;
  parts?: RvParts;
  disabled?: boolean;
  /** The radios' group name, one per screen. */
  name?: string;
}

/** "How new reviews go out": the three modes, each with what it does, and that a change applies to reviews sent after it. */
export function RvModeChoice({ value, onChange, say, parts = {}, disabled = false, name = "rv-mode" }: RvModeChoiceProps) {
  const id = useId();
  return (
    <fieldset className={cx("rv-st-modes", parts.fieldset)} aria-describedby={`${id}-applies`}>
      <legend className={cx("rv-st-legend", parts.strong)}>{say("mode.label")}</legend>
      {RV_MODES.map((mode) => {
        const [label, hint] = MODE_WORDS[mode];
        return (
          <label key={mode} className={cx("rv-st-mode", parts.check)}>
            <input type="radio" name={name} value={mode} checked={value === mode} disabled={disabled} aria-describedby={`${id}-${mode}`} onChange={() => onChange(mode)} />
            <span className="rv-st-mode-words">
              <span className="rv-st-mode-label">{say(label)}</span>
              <span id={`${id}-${mode}`} className={cx("rv-st-mode-hint", parts.hint)}>
                {say(hint)}
              </span>
            </span>
          </label>
        );
      })}
      <p id={`${id}-applies`} className={cx("rv-st-applies", parts.hint)}>
        {say("mode.applies")}
      </p>
    </fieldset>
  );
}

export interface RvModeNoteProps {
  say: RvStaffWords;
  parts?: RvParts;
  busy?: boolean;
  /** The admin's answer: publish at once and hold flagged ones, or keep checking each first. Either way the note is done. */
  onChoose: (mode: "hold" | "check") => void;
}

/**
 * The one-time note of an updated install: it still checks each review first, as it did before the update, and may
 * publish at once instead. The app shows it until it is answered, and keeps the answer.
 */
export function RvModeNote({ say, parts = {}, busy = false, onChoose }: RvModeNoteProps) {
  const id = useId();
  return (
    <div className={cx("rv-st-note", parts.note)} role="note" aria-labelledby={`${id}-t`}>
      <p id={`${id}-t`} className={cx("rv-st-note-title", parts.strong)}>
        {say("note.title")}
      </p>
      <p className="rv-st-note-body">{say("note.body")}</p>
      <div className={cx("rv-st-buttons", parts.buttons)}>
        <button type="button" className={cx(parts.button, parts.primary)} disabled={busy} onClick={() => onChoose("hold")}>
          {say("note.switch")}
        </button>
        <button type="button" className={cx(parts.button)} disabled={busy} onClick={() => onChoose("check")}>
          {say("note.keep")}
        </button>
      </div>
    </div>
  );
}

export interface RvHeldNoteProps {
  hold: RvHold | undefined;
  say: RvStaffWords;
  /** The staff screen's language, to join the reasons. */
  locale: string;
  parts?: RvParts;
}

/**
 * Why a review waits, as the engine's filter found it: the hold itself when the mode held it, else advice for whoever
 * publishes; and a review that can never go up says why. Nothing for a review with no note, or nothing found.
 */
export function RvHeldNote({ hold, say, locale, parts = {} }: RvHeldNoteProps) {
  if (hold === undefined) return null;
  const found = hold.reasons.map((code) => say(CODE_WORDS[code]));
  const lines: string[] = [];
  if (hold.private === "site-off") lines.push(say("held.siteOff"));
  if (hold.private === "not-allowed") lines.push(say("held.notAllowed"));
  if (found.length > 0) lines.push(say(hold.held ? "held.held" : "held.advice", { what: listOf(locale, found) }));
  if (lines.length === 0) return null;
  return (
    <div className={cx("rv-st-held", hold.held ? parts.warn : parts.note)}>
      {lines.map((line) => (
        <p key={line} className="rv-st-held-line">
          {line}
        </p>
      ))}
    </div>
  );
}

/** The button that opens Delete, for the app to show only to the Super Admin and the Admin. */
export function RvDeleteButton({ say, parts = {}, busy = false, onClick }: { say: RvStaffWords; parts?: RvParts; busy?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={cx(parts.button)} disabled={busy} onClick={onClick}>
      {say("delete.open")}
    </button>
  );
}

export interface RvDeleteFormProps {
  say: RvStaffWords;
  parts?: RvParts;
  busy?: boolean;
  /** Deletes it with the reason chosen. A throw keeps the form open. */
  onDelete: (reason: RvReason) => void | Promise<void>;
  onCancel: () => void;
  /** The heading's id, for the app's dialog to be labelled by. */
  headingId?: string;
  heading?: "h2" | "h3";
}

/**
 * Delete one review for good: a reason from the fixed list (never its stars), "This can't be undone", and the
 * button. The app draws it in its own dialog; Escape cancels.
 */
export function RvDeleteForm({ say, parts = {}, busy = false, onDelete, onCancel, headingId, heading = "h2" }: RvDeleteFormProps) {
  const own = useId();
  const id = headingId ?? `${own}-h`;
  const [reason, setReason] = useState<RvReason | null>(null);
  const [err, setErr] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);
  const Heading = heading;
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    onCancel();
  };
  return (
    <div className="rv-st-delete" onKeyDown={keys}>
      <Heading id={id} className={cx("rv-st-title", parts.title)}>
        {say("delete.title")}
      </Heading>
      <fieldset className={cx("rv-st-reasons", parts.fieldset)} aria-invalid={err} aria-describedby={err ? `${own}-err` : undefined}>
        <legend className={cx("rv-st-legend", parts.strong)}>{say("delete.why")}</legend>
        {RV_REASONS.map((one, i) => (
          <label key={one} className={cx("rv-st-reason", parts.check)}>
            <input
              ref={i === 0 ? first : undefined}
              type="radio"
              name={`${own}-reason`}
              value={one}
              checked={reason === one}
              onChange={() => {
                setReason(one);
                setErr(false);
              }}
            />
            {say(RV_REASON_WORDS[one])}
          </label>
        ))}
        {err ? (
          <p id={`${own}-err`} className={cx("rv-st-error", parts.error)} role="alert">
            {say("delete.err")}
          </p>
        ) : null}
      </fieldset>
      {/* `<heading id>-undo`: what the app's dialog is described by. */}
      <p id={`${id}-undo`} className={cx("rv-st-undo", parts.warn)}>
        {say("delete.cantUndo")}
      </p>
      <div className={cx("rv-st-buttons", parts.buttons)}>
        <button type="button" className={cx(parts.button)} onClick={onCancel}>
          {say("delete.cancel")}
        </button>
        <button
          type="button"
          className={cx(parts.button, parts.danger)}
          disabled={busy}
          onClick={() => {
            if (reason === null) {
              setErr(true);
              return;
            }
            void onDelete(reason);
          }}
        >
          {say("delete.confirm")}
        </button>
      </div>
    </div>
  );
}
