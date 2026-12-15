import { Check } from "lucide-react";
import type { PlanItem, PlanStatus } from "../contract";
import { Sources } from "./Sources";

interface Props { items: PlanItem[] | null; error: string | null; onToggle: (item: PlanItem, status: PlanStatus) => void; onRetry: () => void }

export function PlanPanel({ items, error, onToggle, onRetry }: Props) {
  const done = items?.filter((i) => i.status === "done").length ?? 0;
  const total = items?.length ?? 0;
  const current = items?.find((i) => i.status === "in_progress") ?? items?.find((i) => i.status === "todo");
  const days = [...new Set(items?.map((i) => i.day))].sort((a, b) => a - b);
  return (
    <section className="panel" aria-labelledby="plan-title">
      <h2 id="plan-title">Your first week</h2>
      {error && <p className="error" role="alert">{error} <button className="link" onClick={onRetry}>Try again</button></p>}
      {!items && !error && <p className="muted">Loading your plan…</p>}
      {items && total === 0 && <p className="muted">Your plan is empty. Ask a question to get started.</p>}
      {total > 0 && (
        <>
          <progress max={total} value={done} aria-label="Plan progress" />
          <p className="muted small">{done} of {total} done</p>
          {days.map((day) => (
            <div key={day}>
              <h3>Day {day}</h3>
              <ul className="plan">
                {items!.filter((i) => i.day === day).map((item) => {
                  const isDone = item.status === "done";
                  return (
                    <li key={item.id} className={item === current ? "current" : undefined} aria-current={item === current ? "step" : undefined}>
                      <button className="tick" role="checkbox" aria-checked={isDone} aria-label={item.title} onClick={() => onToggle(item, isDone ? "todo" : "done")}>
                        <span className={`circle ${item.status}`}>{isDone && <Check size={14} strokeWidth={3} aria-hidden />}</span>
                      </button>
                      <div>
                        <p className={isDone ? "plan-title finished" : "plan-title"}>{item.title}</p>
                        {!isDone && <p className="muted small">{item.detail}</p>}
                        {item === current && <Sources items={item.refs} label="Start here" />}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
