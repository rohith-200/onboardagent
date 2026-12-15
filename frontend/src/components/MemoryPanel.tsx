import { Fragment } from "react";
import type { LearnerResponse, MemoryFact } from "../contract";
import { firstName } from "../lib";

export function MemoryPanel({ data, error, onRetry }: { data: LearnerResponse | null; error: string | null; onRetry: () => void }) {
  const groups = new Map<string, MemoryFact[]>();
  for (const f of data?.memory ?? []) groups.set(f.label, [...(groups.get(f.label) ?? []), f]);
  return (
    <section className="panel" aria-labelledby="memory-title">
      <h2 id="memory-title">What OnboardAgent remembers{data && ` about ${firstName(data.learner.name)}`}</h2>
      {error && <p className="error" role="alert">{error} <button className="link" onClick={onRetry}>Try again</button></p>}
      {!data && !error && <p className="muted">Loading memories…</p>}
      {data && !groups.size && <p className="muted">Nothing yet. Memories appear as you ask questions.</p>}
      <dl>
        {[...groups].map(([label, facts]) => (
          <Fragment key={label}>
            <dt>{label}</dt>
            {facts.map((f, i) => <dd key={i}>{f.value}{f.when && <span className="muted small"> · {f.when}</span>}</dd>)}
          </Fragment>
        ))}
      </dl>
      {!!data?.graph_path.length && (
        <>
          <h3>How it connects</h3>
          <ol className="path">{data.graph_path.map((n, i) => <li key={i} className={i % 2 ? "edge" : "node"}>{n}</li>)}</ol>
        </>
      )}
    </section>
  );
}
