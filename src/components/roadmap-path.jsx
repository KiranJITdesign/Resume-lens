import { Check, Circle, LockKeyhole } from "lucide-react";

export function RoadmapPath({ steps }) {
  return (
    <ol className="roadmap-path">
      {steps.map((step, index) => (
        <li key={step.title} className={`roadmap-step roadmap-step--${step.state}`}>
          <span className="roadmap-step__node" aria-hidden="true">
            {step.state === "done" ? (
              <Check size={16} />
            ) : step.state === "current" ? (
              <Circle size={13} fill="currentColor" />
            ) : (
              <LockKeyhole size={14} />
            )}
          </span>
          <div>
            <span className="roadmap-step__number">
              STEP {String(index + 1).padStart(2, "0")}
            </span>
            <h3>{step.title}</h3>
            <p>{step.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
