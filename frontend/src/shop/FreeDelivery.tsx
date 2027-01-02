import { getDeliveryZones } from "../api/endpoints";
import { toFreeDelivery } from "../lib/delivery";
import { useAsync } from "../hooks/useAsync";
import { useT } from "../i18n/I18n";
import { useMoney } from "./useMoney";

/**
 * How far this bag is from free delivery, with the courier area that is closest to it. Says nothing when no area offers
 * it, or when the bag is already there: the delivery line in the summary says so then. The amounts are the shop's own.
 */
export function FreeDelivery({ total }: { total: number }) {
  const { t } = useT();
  const { money } = useMoney();
  const zones = useAsync((signal) => getDeliveryZones(signal), []);
  const near = (Array.isArray(zones.data) ? zones.data : [])
    .filter((z) => z.active && (z.kind ?? "COURIER") === "COURIER" && z.freeFrom != null && z.fee > 0)
    .sort((a, b) => a.freeFrom! - b.freeFrom!)[0];
  const left = near ? toFreeDelivery(near, total) : null;
  if (!near || left === null) return null;
  return (
    <div className="av-tofree">
      <p className="av-small">{t("bag.toFree", { amount: money(left), area: near.name })}</p>
      <div className="av-tofree__bar" aria-hidden="true"><i style={{ transform: `scaleX(${Math.min(1, total / near.freeFrom!)})` }} /></div>
    </div>
  );
}
