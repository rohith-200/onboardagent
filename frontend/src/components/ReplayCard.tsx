import type { Replay } from "../contract";
import { Sources } from "./Sources";

export interface ReplayState { loading: boolean; data: Replay | null; error: string | null }

export function ReplayCard({ state, onLoad }: { state: ReplayState; onLoad: () => void }) {
  const { loading, data, error } = state;
  return (
    <section className="panel" id="replay" aria-labelledby="replay-title" aria-busy={loading}>
      <h2 id="replay-title">Replay a senior</h2>
      {!data && !loading && <p className="muted">See how an experienced teammate built a real feature, including what they tried and dropped.</p>}
      {loading && <p className="muted thinking">Finding a session…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {!data && !loading && <button className="btn" onClick={onLoad}>{error ? "Try again" : "Show the steps"}</button>}
      {data && !loading && (
        <>
          <p><strong>{data.title}</strong></p>
          {data.pr && <Sources items={[data.pr]} label="Pull request" />}
          <ol className="steps">
            {data.steps.map((s) => (
              <li key={s.n} className={s.kind}>
                {s.kind === "dead_end" && <span className="tag">Tried, then dropped</span>}
                <p><strong>{s.title}</strong></p>
                <p className="small">{s.detail}</p>
                {s.files.map((f) => <code key={f}>{f}</code>)}
              </li>
            ))}
          </ol>
          <p className="muted small">Entire checkpoint <code>{data.checkpoint_id}</code></p>
        </>
      )}
    </section>
  );
}
