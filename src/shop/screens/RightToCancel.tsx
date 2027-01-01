/**
 * Beside what the shop says of its own returns, while its EU parts are on: the
 * buyer's legal right to cancel stands apart from it. The shop's own returns
 * count their days from the shipping and keep the delivery cost back; the law
 * counts 14 days from the day the goods arrive, and gives the standard delivery
 * of a whole order back too (§ 357 BGB). Without this line the returns text
 * read as if it were all there is. Product research, not legal advice.
 */
import { useI18n } from "../../i18n/index.tsx";
import { hrefOf } from "../route.ts";
import { useShop } from "../store.ts";
import { rich } from "../words.tsx";

/** In a new tab: a return somebody is filling in stays as it is. */
export function RightToCancel({ className }: { className: string }) {
  const { t } = useI18n();
  const euOn = useShop((s) => s.base?.settings.euOn === true);
  if (!euOn) return null;
  const link = (view: "withdraw" | "withdrawalInfo", words: string) => (
    <a href={hrefOf({ view })} target="_blank" rel="noopener">
      {words}
    </a>
  );
  return (
    <p className={className} data-legal="right-to-cancel">
      {rich(t, "pages.ret.eu", { cancel: link("withdraw", t("legal.band.cancel")), withdrawal: link("withdrawalInfo", t("legal.page.withdrawal")) })}
    </p>
  );
}
