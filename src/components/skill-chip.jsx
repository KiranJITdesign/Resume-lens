import { Check, Plus } from "lucide-react";

export function SkillChip({ children, kind = "existing", onClick }) {
  const Icon = kind === "existing" ? Check : Plus;
  const labelPrefix =
    kind === "existing"
      ? "Existing skill"
      : kind === "missing"
        ? "Missing skill"
        : "Recommended skill";

  return (
    <button
      className={`skill-chip skill-chip--${kind}`}
      type="button"
      onClick={onClick}
      aria-label={`${labelPrefix}: ${children}`}
    >
      <Icon size={13} strokeWidth={2.4} aria-hidden="true" />
      {children}
    </button>
  );
}
