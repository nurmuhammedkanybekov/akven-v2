import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { checkout, getDeliveryZones, getMyDetails, saveMyDetails } from "../api/endpoints";
import type { DeliveryKind, Country, FulfillmentMethod, PaymentMethod } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { useCart } from "../cart/CartContext";
import { useQuote } from "../cart/useQuote";
import { Alert, Skeleton } from "../components/Alert";
import { useShopInfo } from "../shop/useShopInfo";
import { focusFirstInvalid } from "../lib/formCheck";
import { Button } from "../components/Button";
import { Input, Textarea } from "../components/Field";
import { WalletSheet } from "../components/WalletSheet";
import { useT } from "../i18n/I18n";
import type { MessageKey } from "../i18n/en";
import { useMoney } from "../shop/useMoney";
import { newId } from "../lib/ids";
import { deliveryFee, toFreeDelivery } from "../lib/delivery";
import { useAsync } from "../hooks/useAsync";
import { newWalletToken } from "../lib/wallet";
import { GiftSummary } from "../components/GiftSummary";
import { giftForCheckout, setGift, useGift } from "../shop/useGift";

/**
 * One page: who to contact, how you get it, what it costs (from the server, never from the browser), and two wallet
 * buttons. Each attempt carries a fresh Idempotency-Key, so a double click or a retry can never pay twice.
 */
export function CheckoutPage() {
  const { money, shown, usd } = useMoney();
  const cart = useCart();
  const { session } = useAuth();
  const navigate = useNavigate();
  const { quote, loading, offline } = useQuote(cart.lines, session?.email ?? null);
  const gift = useGift();
  // NONE: this installation takes no payments (started outside demo mode); SIMULATED: the demo wallet.
  const info = useShopInfo();
  const payments = info?.payments;
  // Until the shop's info arrives (or if it cannot be read) the wallets stay offered, as before; the server decides.
  const online = payments !== "NONE";
  // Reserve now and pay in person (cash or a bank app) at the stall or to the courier: needs no payment provider.
  const payLater = info?.payAtHandover === true;

  // Without an account the customer orders as a guest: the email takes the account's place.
  const guest = !session;
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [method, setMethod] = useState<FulfillmentMethod>("PICKUP");
  const [address, setAddress] = useState("");
  const [country, setCountry] = useState<Country>("KG");
  const [zoneId, setZoneId] = useState<string | null>(null);
  // Delivery goes one of two ways: the family's courier around Bishkek, or a cargo carrier to the regions and abroad.
  const [kind, setKind] = useState<DeliveryKind>("COURIER");
  const zones = useAsync((signal) => getDeliveryZones(signal), []);
  // The details the customer asked us to remember: filled in once, never over what they have typed.
  const [remember, setRemember] = useState(false);
  const [hadDetails, setHadDetails] = useState(false);
  useEffect(() => {
    if (!session) return;
    let live = true;
    getMyDetails().then((d) => {
      if (!live || !(d.contactName || d.contactPhone || d.address)) return;
      setHadDetails(true); setRemember(true);
      setName((v) => v || d.contactName || "");
      setPhone((v) => v || d.contactPhone || "");
      setAddress((v) => v || d.address || "");
      if (d.address || d.zoneId) setMethod((m) => (m === "PICKUP" && d.zoneId ? "DELIVERY" : m));
      if (d.country) setCountry(d.country);
      if (d.zoneId) setZoneId(d.zoneId);
    }).catch(() => undefined);
    return () => { live = false; };
  }, [session]);
  const { t, lang } = useT();
  const [note, setNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<PaymentMethod | null>(null);
  const [busy, setBusy] = useState(false);
  // Set once an order is placed. An empty bag must mean "nothing to buy" only while we have not just bought it:
  // the router defers navigation, so without this the empty-bag redirect would beat the move to the confirmation page.
  const [placed, setPlaced] = useState(false);
  const attemptKey = useRef(newId());

  if (cart.lines.length === 0 && !placed) return <Navigate to="/cart" replace />;
  const itemsTotal = quote?.total ?? cart.lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0);
  // Anything but a list (an old server, a proxy page) counts as not known yet, never as a crash.
  const allZones = Array.isArray(zones.data) ? zones.data : [];
  const kindOf = (z: { kind?: DeliveryKind }) => z.kind ?? "COURIER";
  // A saved area decides the kind it belongs to.
  const savedZone = zoneId ? allZones.find((z) => z.id === zoneId) : undefined;
  const activeKind: DeliveryKind = savedZone ? kindOf(savedZone) : kind;
  const ofKind = allZones.filter((z) => kindOf(z) === activeKind);
  const kinds = (["COURIER", "CARGO"] as const).filter((k) => allZones.some((z) => kindOf(z) === k));
  const countries = (["KG", "KZ", "UZ", "RU"] as const).filter((c) => ofKind.some((z) => z.country === c));
  const inCountry = activeKind === "COURIER" ? ofKind : ofKind.filter((z) => z.country === country);
  const zone = method === "DELIVERY" ? inCountry.find((z) => z.id === zoneId) ?? inCountry[0] ?? null : null;
  const fee = zone ? deliveryFee(zone, itemsTotal) : 0;
  const toFree = zone ? toFreeDelivery(zone, itemsTotal) : null;
  const total = Math.round((itemsTotal + fee) * 100) / 100;
  const noDelivery = method === "DELIVERY" && Array.isArray(zones.data) && allZones.length === 0;
  const days = (z: { daysMin: number | null; daysMax: number | null }) => z.daysMin == null ? t("co.daysAgreed")
    : z.daysMax == null || z.daysMax === z.daysMin ? t("co.day", { n: z.daysMin }) : t("co.days", { min: z.daysMin, max: z.daysMax });

  const formRef = useRef<HTMLFormElement>(null);
  function validate(): boolean {
    const errs: Record<string, string> = {};
    if (guest && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email.trim())) errs.email = t("co.errEmail");
    if (!name.trim()) errs.name = t("co.errName");
    if (!/^[0-9+()\-\s]{6,40}$/.test(phone.trim())) errs.phone = t("co.errPhone");
    if (method === "DELIVERY" && !address.trim()) errs.address = t("co.errAddress");
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }
  function choose(how: PaymentMethod, e?: FormEvent) {
    e?.preventDefault();
    setError(null);
    if (!validate()) { focusFirstInvalid(formRef.current); return; }
    if (how === "PAY_AT_HANDOVER") void pay(how, false);     // nothing to confirm in a wallet: the order is only reserved
    else setSheet(how);
  }

  async function pay(payment: PaymentMethod, declined: boolean) {
    setBusy(true); setError(null);
    try {
      const order = await checkout({
        items: cart.lines.map((l) => ({ sku: l.sku, quantity: l.quantity, negotiationSessionId: l.negotiationSessionId })),
        fulfillment: { method, contactName: name.trim(), contactPhone: phone.trim(), address: method === "DELIVERY" ? address.trim() : null, note: note.trim() || null,
          country: method === "DELIVERY" ? zone?.country ?? country : null, zoneId: method === "DELIVERY" ? zone?.id ?? null : null },
        payment: payment === "PAY_AT_HANDOVER" ? { method: payment } : { method: payment, token: newWalletToken(payment, declined) },
        gift: giftForCheckout(gift),
        lang,
        ...(guest ? { email: email.trim() } : {}),
      }, attemptKey.current);
      setPlaced(true);
      // Keep (or update) the details for next time only when asked; a failure here never spoils the order.
      if (remember && !guest) {
        void saveMyDetails({ contactName: name.trim(), contactPhone: phone.trim(), address: method === "DELIVERY" ? address.trim() : null,
          country: method === "DELIVERY" ? zone?.country ?? country : null, zoneId: method === "DELIVERY" ? zone?.id ?? null : null }).catch(() => undefined);
      }
      cart.clear();
      setGift(null);
      // A guest's order opens with its private link: the key rides after the "#", which never reaches a server.
      navigate(`/orders/${order.id}${order.accessToken ? `#t=${order.accessToken}` : ""}`, { replace: true, state: { justPaid: true } });
    } catch (e) {
      setSheet(null);
      const api = e instanceof ApiError ? e : null;
      // Only a lost connection may reuse the key: the request might have gone through. Every answer from the server is final for its key.
      if (!api || api.status !== 0) attemptKey.current = newId();
      setError(api ? api.message : t("co.errGeneric"));
      if (api?.fieldErrors) setFieldErrors(Object.fromEntries(Object.entries(api.fieldErrors).map(([k, v]) => [k.split(".").pop()!, v])));
    } finally { setBusy(false); }
  }

  return (
    <div className="av-container av-page">
      <header className="av-page__head"><h1>{t("co.title")}</h1></header>
      {offline && <Alert tone="danger">{t("co.offline")}</Alert>}
      {error && <Alert tone="danger">{error} {error.match(/left|sold out|no longer/i) && <Link to="/cart">{t("co.review")}</Link>}</Alert>}
      {quote && !quote.canCheckout && <Alert tone="danger">{t("co.changed")} <Link to="/cart">{t("co.review")}</Link></Alert>}

      <div className="av-cart">
        <form ref={formRef} className="av-card-form" noValidate onSubmit={(e) => choose(payLater ? "PAY_AT_HANDOVER" : "APPLE_PAY", e)} aria-label={t("co.formLabel")}>
          {guest && (
            <div className="av-guest">
              <p><strong>{t("co.guestTitle")}</strong> {t("co.guestLead")}</p>
              <p className="av-small"><Link to="/login?next=%2Fcheckout">{t("co.signInInstead")}</Link></p>
            </div>
          )}
          {guest && cart.lines.some((l) => l.negotiationSessionId) && <Alert>{t("co.offerNeedsAccount")} <Link to="/login?next=%2Fcheckout">{t("auth.signin")}</Link></Alert>}
          <h2 className="av-formtitle">{t("co.contact")}</h2>
          {guest && <Input label={t("co.email")} type="email" autoComplete="email" inputMode="email" value={email} hint={t("co.emailHint")}
                           error={fieldErrors.email} onChange={(e) => setEmail(e.target.value)} />}
          <div className="av-formgrid">
            <Input label={t("co.name")} autoComplete="name" value={name} error={fieldErrors.name ?? fieldErrors.contactName} onChange={(e) => setName(e.target.value)} />
            <Input label={t("co.phone")} type="tel" autoComplete="tel" value={phone} error={fieldErrors.phone ?? fieldErrors.contactPhone} hint={t("co.phoneHint")} onChange={(e) => setPhone(e.target.value)} />
          </div>

          <fieldset className="av-option">
            <legend className="av-label">{t("co.how")}</legend>
            <div className="av-ways" role="radiogroup" aria-label={t("co.how")}>
              <label className="av-radiocard"><input type="radio" name="fulfilment" checked={method === "PICKUP"} onChange={() => setMethod("PICKUP")} /><span><strong>{t("co.pickup")}</strong><br /><span className="av-small">{t("co.pickupS")}</span></span></label>
              {kinds.length === 0 && (
                <label className="av-radiocard"><input type="radio" name="fulfilment" checked={method === "DELIVERY"} onChange={() => setMethod("DELIVERY")} /><span><strong>{t("co.delivery")}</strong><br /><span className="av-small">{t("co.deliveryS")}</span></span></label>
              )}
              {kinds.map((k) => (
                <label key={k} className="av-radiocard">
                  <input type="radio" name="fulfilment" checked={method === "DELIVERY" && activeKind === k}
                         onChange={() => { setMethod("DELIVERY"); setKind(k); setZoneId(null); if (k === "COURIER") setCountry("KG"); }} />
                  <span><strong>{t(k === "COURIER" ? "co.courier" : "co.cargo")}</strong><br /><span className="av-small">{t(k === "COURIER" ? "co.courierS" : "co.cargoS")}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          {noDelivery && <Alert tone="danger">{t("co.noDelivery")}</Alert>}
          {method === "DELIVERY" && activeKind === "CARGO" && countries.length > 0 && (
            <label className="av-field">
              <span className="av-label">{t("order.country")}</span>
              <select className="av-select" value={country} onChange={(e) => { setCountry(e.target.value as Country); setZoneId(null); }}>
                {countries.map((c) => <option key={c} value={c}>{t(`country.${c}` as MessageKey)}</option>)}
              </select>
            </label>
          )}
          {method === "DELIVERY" && inCountry.length > 0 && (
            <fieldset className="av-option av-zones">
              <legend className="av-label">{t(activeKind === "CARGO" ? "co.carrier" : "co.area")}</legend>
              {inCountry.map((z) => {
                const f = deliveryFee(z, itemsTotal);
                return (
                  <label key={z.id} className="av-radiocard av-zone">
                    <input type="radio" name="zone" checked={zone?.id === z.id} onChange={() => setZoneId(z.id)} />
                    <span className="av-zone__name"><strong>{z.name}</strong><span className="av-small">{days(z)}</span>
                      {z.note && <span className="av-small av-zone__note">{z.note}</span>}</span>
                    <span className="av-zone__fee">
                      <strong>{f === 0 ? t("co.free") : money(f)}</strong>
                      {z.freeFrom != null && f > 0 && <span className="av-small">{t("co.freeFrom", { amount: money(z.freeFrom) })}</span>}
                      {z.payOnReceipt && <span className="av-small av-zone__receipt">{t("co.payOnReceipt")}</span>}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          )}
          {method === "DELIVERY" && <Textarea label={t(activeKind === "CARGO" ? "co.addressCargo" : "co.address")} hint={t(activeKind === "CARGO" ? "co.addressCargoHint" : "co.addressHint")}
                                               rows={2} value={address} error={fieldErrors.address} onChange={(e) => setAddress(e.target.value)} />}
          <Textarea label={t("co.note")} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          {!guest && <label className="av-check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> {t(hadDetails ? "co.rememberAgain" : "co.remember")}</label>}

          <h2 className="av-formtitle">{t("co.payment")}</h2>
          {payLater && <p className="av-small">{t(method === "DELIVERY" ? "co.payLaterDeliveryS" : "co.payLaterS")}</p>}
          {online && <p className="av-small">{t(payLater ? "co.paymentOrS" : "co.paymentS")}</p>}
          {payments === "SIMULATED" && <p className="av-demonote"><span className="av-demotag">{t("pay.demoTag")}</span> {t("pay.demoCheckout")}</p>}
          {/* On a phone the order sits under the form: the amount is said here, before anyone presses "Pay". */}
          <p className="av-topay" aria-live="polite"><span>{t("co.toPay")}</span> <strong className="av-price">{money(total)}</strong> <a href="#order-summary">{t("co.seeOrder")}</a></p>
          {!online && !payLater ? (
            <Alert>{t("co.noPayments")} <Link to="/cart">{t("co.noPaymentsBag")}</Link></Alert>
          ) : (
          <div className="av-paybtns">
            {payLater && <Button size="lg" type="button" loading={busy && !sheet} onClick={() => choose("PAY_AT_HANDOVER")} disabled={!quote?.canCheckout || offline || busy || noDelivery}>{t(method === "DELIVERY" ? "co.payLaterDelivery" : "co.payLater")}</Button>}
            {online && <Button size="lg" type="button" variant={payLater ? "secondary" : "primary"} onClick={() => choose("APPLE_PAY")} disabled={!quote?.canCheckout || offline || busy || noDelivery}>{t("co.apple")}{payments === "SIMULATED" ? ` (${t("pay.demoTag")})` : ""}</Button>}
            {online && <Button size="lg" type="button" variant="secondary" onClick={() => choose("GOOGLE_PAY")} disabled={!quote?.canCheckout || offline || busy || noDelivery}>{t("co.google")}{payments === "SIMULATED" ? ` (${t("pay.demoTag")})` : ""}</Button>}
          </div>
          )}
        </form>

        <aside className="av-summary" id="order-summary" aria-label={t("co.summary")}>
          <h2>{t("co.summary")}</h2>
          {loading && !quote ? <Skeleton height={80} /> : (
            <ul className="av-minilines">
              {(quote?.lines ?? []).map((l) => (
                <li key={l.sku}>
                  <span>{l.quantity} × {l.productName}<br /><span className="av-small av-muted">{l.variantLabel}{l.discountPct ? ` · ${t("co.off", { pct: l.discountPct })}` : ""}</span></span>
                  <span className="av-price">{l.lineTotal != null ? money(l.lineTotal) : "–"}</span>
                </li>
              ))}
            </ul>
          )}
          {gift && <GiftSummary gift={gift} edit />}
          <dl className="av-totals">
            {zone && <div><dt>{t("co.socks")}</dt><dd className="av-price">{money(itemsTotal)}</dd></div>}
            {zone && <div><dt>{t("co.deliveryLine")} · {zone.name}</dt><dd className="av-price">{fee === 0 ? t("co.free") : money(fee)}</dd></div>}
            {zone?.payOnReceipt && <div><dt className="av-small">{t("co.carrierLine")}</dt><dd className="av-small">{t("co.carrierOnReceipt")}</dd></div>}
            <div className="av-totals__grand"><dt>{t("cart.total")}</dt><dd className="av-price av-price--lg">{money(total)}</dd></div>
          </dl>
          {toFree != null && <p className="av-small av-zones__hint">{t("co.toFree", { amount: money(toFree) })}</p>}
          {shown === "KGS" && <p className="av-small av-muted">{t("price.chargedUsd", { usd: usd(total) })}</p>}
        </aside>
      </div>

      <WalletSheet method={sheet} total={total} busy={busy} onCancel={() => setSheet(null)} onConfirm={pay} />
    </div>
  );
}
