import { useState } from "react";
import { ArrowUpRight, Check, History } from "lucide-react";
import type { PlanItem, PlanStatus, WelcomeBack } from "../contract";
import { Sources } from "./Sources";

interface Props {
  items: PlanItem[] | null;
  today: number;
  recap: WelcomeBack | null;
  error: string | null;
  onRetry: () => void;
  onToggle: (item: PlanItem, status: PlanStatus) => Promise<void>;
}

const stops = ["Settling in", "Finding flow", "The outbox", "First change", "Ship it"];

export function Journey({ items, today, recap, error, onRetry, onToggle }: Props) {
  const [selection, select] = useState<number>();
  const [pending, setPending] = useState<string[]>([]);
  const days = [...new Set(items?.map(item => item.day))].sort((a, b) => a - b);
  const day = [selection, today].find(value => value !== undefined && days.includes(value)) ?? days[0] ?? today;
  const tasks = items?.filter(item => item.day === day) ?? [];
  const current = tasks.find(item => item.status === "in_progress") ?? tasks.find(item => item.status === "todo");
  async function toggle(item: PlanItem) {
    setPending(ids => [...ids, item.id]);
    try { await onToggle(item, item.status === "done" ? "todo" : "done"); }
    finally { setPending(ids => ids.filter(id => id !== item.id)); }
  }
  return <>
    <nav className="day-rail" aria-label="Choose an onboarding day">
      <span className="j-label">Week one</span>
      {days.map(d => <button key={d} aria-label={`Day ${d}: ${stops[d-1] ?? "Plan"}`} aria-current={day === d ? "step" : undefined} onClick={() => select(d)}>
        <small>Day</small><b>{String(d).padStart(2,"0")}</b><span>{stops[d-1] ?? "Plan"}</span>
      </button>)}
      {items && <small className="rail-count">{items.filter(i => i.status === "done").length} / {items.length} done</small>}
    </nav>
    <section className="journey-story" aria-label="Selected day’s plan">
      <span className="j-label">GTM Office &nbsp; / &nbsp; Day {String(day).padStart(2,"0")}</span>
      <h1>{day === today ? <>A little less new.<br/>A little more you.</> : stops[day-1] ?? `Day ${day}`}</h1>
      {recap && <details className="journey-recap"><summary><History size={19}/><span>{recap.message.split(". ")[0].replace(/\.$/, "")}.</span></summary><p>{recap.message}</p>{recap.recalled.map((fact,i) => <small key={i}>{fact.label} · {fact.value}</small>)}</details>}
      <div className="j-section"><h2>Your journey</h2><small>{tasks.length} steps · Day {day}</small></div>
      {error && <p className="error" role="alert">{error} <button className="link" onClick={onRetry}>Retry</button></p>}
      {!items && !error && <p role="status">Loading your plan…</p>}
      {items && !tasks.length && <p>Your plan has no steps for this day.</p>}
      <ol className="j-timeline">{tasks.map(item => <li key={item.id} className={item === current ? "j-current" : ""}>
        <span className="j-label">{item.status === "done" ? "Completed" : item === current ? "Next step" : "Coming up"}</span>
        <h3>{item.title}</h3><p>{item.detail}</p><Sources items={item.refs}/>
        <button className="j-check" disabled={pending.includes(item.id)} aria-pressed={item.status === "done"} onClick={() => void toggle(item)}>
          {item.status === "done" ? <Check size={15}/> : <ArrowUpRight size={15}/>}
          {item.status === "done" ? "Completed · Undo" : "Mark complete"}
        </button>
      </li>)}</ol>
    </section>
  </>;
}
