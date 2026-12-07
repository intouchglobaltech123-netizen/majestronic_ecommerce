// Where the customer is in the buying flow: Cart → Sign in → Address & payment → Pay & confirm.
const STEPS = ["Cart", "Sign in", "Address & payment", "Pay & confirm"];

/** at = current step (0–3); 4 = all done. */
export function Steps({ at }: { at: 0 | 1 | 2 | 3 | 4 }) {
  return (
    <ol className="mz-steps" aria-label="Checkout steps">
      {STEPS.map((s, i) => (
        <li key={s} className={i < at ? "done" : i === at ? "cur" : ""} aria-current={i === at ? "step" : undefined}>
          <i>{i < at ? "✓" : i + 1}</i><span>{s}</span>
        </li>
      ))}
    </ol>
  );
}
