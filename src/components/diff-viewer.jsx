export function DiffViewer({
  before,
  after,
  leftLabel = "Before",
  rightLabel = "After · suggested",
}) {
  return (
    <div className="diff-viewer">
      <section className="diff-pane diff-pane--before">
        <span className="field-label">{leftLabel}</span>
        <p>{before}</p>
      </section>
      <section className="diff-pane diff-pane--after">
        <span className="field-label">{rightLabel}</span>
        <p>{after}</p>
      </section>
    </div>
  );
}
