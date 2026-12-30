import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ApiError } from "../api/client";
import { setNewPassword } from "../api/endpoints";
import { Alert } from "../components/Alert";
import { AuthShell } from "../components/AuthShell";
import { Button } from "../components/Button";
import { Input } from "../components/Field";
import { useT } from "../i18n/I18n";
import { focusFirstInvalid } from "../lib/formCheck";

/**
 * Opened from the email: /reset-password#t=<token>. The token is taken out of the address at once, so it stays in
 * neither the browser's history nor a screenshot.
 */
export function ResetPasswordPage() {
  const { t, lang } = useT();
  const form = useRef<HTMLFormElement>(null);
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("t") ?? "");
  const [password, setPassword] = useState("");
  const [invalid, setInvalid] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname); }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    const problem = !password ? t("auth.needPassword") : password.length < 8 ? t("auth.short") : undefined;
    setInvalid(problem); setError(null);
    if (problem) { focusFirstInvalid(form.current); return; }
    setBusy(true);
    try { await setNewPassword(token, password, lang); setDone(true); }
    catch (err) { setError(err instanceof ApiError ? err.message : t("co.errGeneric")); }
    finally { setBusy(false); }
  }

  return (
    <AuthShell title={t("reset.title")} lead={done || !token ? undefined : t("reset.lead")}>
      {done ? (
        <><Alert tone="success">{t("reset.done")}</Alert><Button to="/login" size="lg" block>{t("auth.signin")}</Button></>
      ) : !token ? <Alert tone="neutral">{t("reset.noLink")}</Alert> : (
        <form ref={form} className="av-stack" onSubmit={save} noValidate>
          {error && <Alert tone="danger">{error}</Alert>}
          <Input label={t("reset.password")} type="password" autoComplete="new-password" value={password} error={invalid} hint={t("auth.hint")} onChange={(e) => setPassword(e.target.value)} required />
          <Button type="submit" size="lg" block loading={busy}>{t("reset.save")}</Button>
        </form>
      )}
      {!done && <p className="av-auth__switch"><Link to="/forgot-password">{t("reset.again")}</Link></p>}
    </AuthShell>
  );
}
