import { useState } from "react";
import { useT } from "../i18n/I18n";
import { MinusIcon, PlusIcon } from "./icons";

interface Props { value: number; min?: number; max: number; onChange: (next: number) => void; label?: string }

/**
 * +/- control that can never go outside [min, max]; max is the variant's available stock. The number can be typed too:
 * fifty pairs should not take forty-nine clicks. What was typed counts on Enter or on leaving the field, cut to what is
 * there; an empty field goes back to the amount before.
 */
export function QuantityStepper({ value, min = 1, max, onChange, label }: Props) {
  const { t } = useT();
  const [typed, setTyped] = useState<string | null>(null);
  function done() {
    const n = typed ? Math.min(max, Math.max(min, Number(typed))) : value;
    setTyped(null);
    if (n !== value) onChange(n);
  }
  return (
    <div className="av-stepper" role="group" aria-label={label ?? t("pdp.quantity")}>
      <button type="button" aria-label={t("qty.less")} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <MinusIcon />
      </button>
      <input type="text" inputMode="numeric" autoComplete="off" aria-label={label ?? t("pdp.quantity")} value={typed ?? String(value)}
        onChange={(e) => setTyped(e.target.value.replace(/\D/g, "").slice(0, 3))} onFocus={(e) => e.target.select()} onBlur={done}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); done(); } if (e.key === "Escape" && typed !== null) { e.stopPropagation(); setTyped(null); } }} />
      <button type="button" aria-label={t("qty.more")} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <PlusIcon />
      </button>
    </div>
  );
}
