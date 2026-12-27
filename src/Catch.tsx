/**
 * What stands in for a screen that could not be drawn: a line and "Load
 * again". A shop page or a desk left open while the app was updated asks for a
 * file that is gone, and without this it goes blank. The basket is kept on the
 * device, so loading again goes on from it.
 */
import { Component, type ReactNode } from "react";

import { createRoot } from "react-dom/client";

import { I18nProvider, useI18n } from "./i18n/index.tsx";

export class Catch extends Component<{ children: ReactNode; again?: () => void }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  override render(): ReactNode {
    return this.state.failed ? <LoadAgain again={this.props.again ?? (() => window.location.reload())} /> : this.props.children;
  }
}

/** The same, where the app's own start could not be loaded: nothing of it is there to draw it. */
export function drawLoadAgain(mount: HTMLElement, again: () => void = () => window.location.reload()): void {
  createRoot(mount).render(
    <I18nProvider>
      <LoadAgain again={again} />
    </I18nProvider>,
  );
}

// Drawn with the tokens alone: the shop's sheet and the desk's are not both there.
function LoadAgain({ again }: { again: () => void }) {
  const { t } = useI18n();
  return (
    <main role="alert" data-load-again="" style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "var(--bg)", color: "var(--fg)" }}>
      <div style={{ maxInlineSize: 440, textAlign: "center" }}>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, letterSpacing: "-.02em" }}>{t("catch.title")}</h1>
        <p style={{ margin: "10px 0 18px", fontSize: 15, lineHeight: 1.5, color: "var(--fg-muted)" }}>{t("catch.body")}</p>
        <button type="button" style={{ minBlockSize: 48, padding: "0 20px", border: "none", borderRadius: "var(--radius-control)", background: "var(--accent)", color: "var(--accent-fg)", font: "inherit", fontWeight: 700, cursor: "pointer" }} onClick={again}>
          {t("catch.again")}
        </button>
      </div>
    </main>
  );
}
