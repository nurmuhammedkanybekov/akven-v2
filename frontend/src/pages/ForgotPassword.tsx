import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ApiError } from "../api/client";
import { askForReset } from "../api/endpoints";
import { Alert } from "../components/Alert";
import { AuthShell } from "../components/AuthShell";
import { Button } from "../components/Button";
import { Input } from "../components/Field";
import { useT } from "../i18n/I18n";
import { credentialErrors, focusFirstInvalid } from "../lib/formCheck";

/** "I forgot my password". Says the same thing whether or not the email has an account, so it tells nobody who shops here. */
export function ForgotPasswordPage() {
  const { t, lang } = useT();
  const form = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState("");
  const [invalid, setInvalid] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function send(e: FormEvent) {
    e.preventDefault();
    const problem = credentialErrors(email, "-", t).email;
    setInvalid(problem); setError(null);
    if (problem) { focusFirstInvalid(form.current); return; }
    setBusy(true);
    try { await askForReset(email.trim(), lang); setSent(true); }
    catch (err) { setError(err instanceof ApiError ? err.message : t("co.errGeneric")); }
    finally { setBusy(false); }
  }

  return (
    <AuthShell title={t("forgot.title")} lead={sent ? undefined : t("forgot.lead")}>
      {sent ? <Alert tone="success">{t("forgot.sent")}</Alert> : (
        <form ref={form} className="av-stack" onSubmit={send} noValidate>
          {error && <Alert tone="danger">{error}</Alert>}
          <Input label={t("auth.email")} type="email" autoComplete="email" value={email} error={invalid} onChange={(e) => setEmail(e.target.value)} required />
          <Button type="submit" size="lg" block loading={busy}>{t("forgot.send")}</Button>
        </form>
      )}
      <p className="av-auth__switch"><Link to="/login">{t("forgot.back")}</Link></p>
    </AuthShell>
  );
}
