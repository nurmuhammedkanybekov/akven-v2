import type { ReactNode } from "react";
import { useT } from "../i18n/I18n";
import type { MessageKey } from "../i18n/en";

const PERKS: MessageKey[] = ["auth.perk1", "auth.perk2", "auth.perk3", "auth.perk4"];

/** Sign in and create an account share one frame: the form, and under it what an account is good for. */
export function AuthShell({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  const { t } = useT();
  return (
    <div className="av-container av-auth">
      <div className="av-auth__form">
        <h1>{title}</h1>
        {lead && <p className="av-small">{lead}</p>}
        {children}
      </div>
      <aside className="av-auth__why">
        <h2>{t("auth.perks")}</h2>
        <ul>{PERKS.map((k) => <li key={k}>{t(k)}</li>)}</ul>
      </aside>
    </div>
  );
}
