/**
 * The band across the top of a skin preview tab (`preview.ts`): what it is, "Make it live", and back to the desk.
 * Drawn only while the tab is a preview the desk's Skin pane opened; never on the live shop, never in a slot.
 */
import { Eye } from "lucide-react";

import { useI18n } from "../i18n/index.tsx";
import { askMakeLive, closePreview, usePreview } from "./preview.ts";

export function PreviewBand() {
  const { t } = useI18n();
  const preview = usePreview();
  if (preview === null) return null;
  const line = preview.state === "live" ? t("theme.preview.live") : preview.state === "failed" ? t("theme.preview.failed") : t("theme.preview.line");
  return (
    <div className="nl-preview" role="region" aria-label={t("theme.preview.badge")}>
      <div className="nl-preview-in">
        <span className="nl-preview-badge">
          <Eye size={15} aria-hidden="true" />
          {t("theme.preview.badge")}
        </span>
        <span className="nl-preview-line" role="status">
          {line}
        </span>
        <span className="nl-preview-acts">
          {preview.state === "live" ? null : (
            <button type="button" className="nl-preview-btn" data-primary="" disabled={preview.state === "saving"} onClick={askMakeLive}>
              {preview.state === "saving" ? t("theme.preview.making") : t("theme.preview.make")}
            </button>
          )}
          <button type="button" className="nl-preview-btn" onClick={closePreview}>
            {t("theme.preview.close")}
          </button>
        </span>
      </div>
    </div>
  );
}
