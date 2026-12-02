/**
 * THE CUSTOMER SURFACE'S GATE (plan 84, after Maker's plan 83 F4), drawn in
 * place of any screen the visitor may not open:
 *
 *   - closed: "This shop is closed";
 *   - sign in: the shop's own e-mailed code (the same form as Sign in), or
 *     the link from the e-mail (the sign-in page, `/c#…`, stays open);
 *   - not invited: signed in with an address the shop has not asked in,
 *     "ask the shop", and a way to sign in with another address.
 *
 * Each says that the legal pages (and, while the EU parts are on, "Cancel a
 * contract") open without signing in: the legal band under it is unchanged.
 * A rules screen: the shop's own, never a skin's.
 */
import { Lock, Store, UserX } from "lucide-react";
import type { ReactNode } from "react";

import { useI18n, type MessageKey } from "../../i18n/index.tsx";
import { signOutOfGate } from "../gate.ts";
import { checkTarget } from "../skin/routes.ts";
import { useShop } from "../store.ts";
import { CodeFlow } from "./AfterCode.tsx";

function Frame({ icon, title, children }: { icon: ReactNode; title: MessageKey; children: ReactNode }) {
  const { t } = useI18n();
  // The owner's name for this surface ("Members"), above the heading; surface one's is the shop's own.
  const name = useShop((s) => s.surface?.name ?? null);
  const euOn = useShop((s) => s.base?.settings.euOn === true);
  // A shop Adminium closed without a key to read anything by has no legal band to point to.
  const band = useShop((s) => s.base !== null);
  return (
    <main id="main" className="nl-page nl-after nl-after--narrow">
      <section className="nl-panel nl-code-card" aria-labelledby="nl-gate-title" data-gate="">
        <div className="nl-gate-head">
          <span className="nl-gate-icon" aria-hidden="true">
            {icon}
          </span>
          <div>
            {name !== null && <span className="nl-gate-name">{name}</span>}
            <h1 id="nl-gate-title" className="nl-h2">
              {t(title)}
            </h1>
          </div>
        </div>
        {children}
        {band && <p className="nl-gate-legal">{t(euOn ? "gate.legalCancel" : "gate.legal")}</p>}
      </section>
    </main>
  );
}

function Closed() {
  const { t } = useI18n();
  return (
    <Frame icon={<Store size={18} />} title="gate.closed.title">
      <p className="nl-code-sub">{t("gate.closed.body")}</p>
    </Frame>
  );
}

function SignIn() {
  const { t } = useI18n();
  const audience = useShop((s) => s.surface?.audience ?? "signed-in");
  return (
    <Frame icon={<Lock size={18} />} title="gate.signIn.title">
      <p className="nl-code-sub">{t(audience === "group" ? "gate.signIn.group" : "gate.signIn.signedIn")}</p>
      <CodeFlow which="gate" />
    </Frame>
  );
}

function NotMember() {
  const { t } = useI18n();
  // The shop's own address, where it gives one that checks out as an address and nothing else.
  const email = useShop((s) => s.base?.settings.email?.trim() || null);
  const mail = email === null ? null : checkTarget(`mailto:${email}`);
  return (
    <Frame icon={<UserX size={18} />} title="gate.member.title">
      <p className="nl-code-sub">{t("gate.member.body")}</p>
      <div className="nl-gate-actions">
        {mail !== null && (
          <a className="nl-btn nl-btn--accent" href={mail}>
            {t("gate.member.write")}
          </a>
        )}
        <button type="button" className="nl-btn nl-btn--quiet" onClick={() => void signOutOfGate()}>
          {t("gate.member.other")}
        </button>
      </div>
    </Frame>
  );
}

export function GateScreen() {
  const gate = useShop((s) => s.gate);
  if (gate === "sign-in") return <SignIn />;
  if (gate === "not-member") return <NotMember />;
  return <Closed />;
}
