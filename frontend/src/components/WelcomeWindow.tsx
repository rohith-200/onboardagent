import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import type { Welcome } from "../contract";
import { firstName, longDate } from "../lib";
import { PersonCard } from "./PersonCard";
import { Sources } from "./Sources";

interface Props { open: boolean; data: Welcome | null; error: string | null; onClose: () => void; onRetry: () => void }

const List = ({ items, kind }: { items: string[]; kind?: "checklist" }) => <ul className={kind ?? "bullets"}>{items.map((x) => <li key={x}>{x}</li>)}</ul>;

function sections(w: Welcome): { title: string; body: ReactNode }[] {
  const { project: p, learner } = w;
  return [
    { title: "Welcome", body: <>
      <h2>Welcome, {firstName(learner.name)}</h2>
      <p>OnboardAgent helps you learn the code, find the right people and pick up where you left off. This short tour covers your project and your team.</p>
      <p><strong>Your start date:</strong> {longDate(learner.start_date)}</p>
    </> },
    { title: "About the project", body: <><h2>{p.name}</h2><p>{p.about}</p><Sources items={w.sources} /></> },
    { title: "What's expected of you", body: <><h2>What's expected of you</h2><List items={p.expectations} kind="checklist" /></> },
    { title: "Where the project is now", body: <><h2>Where the project is now</h2><List items={p.current_state} /></> },
    { title: "Long-term goals", body: <><h2>Long-term goals</h2><List items={p.long_term_goals} /></> },
    { title: "What's hot right now", body: <><h2>What's hot right now</h2><List items={p.hot_now} /></> },
    { title: "Your team", body: <>
      <h2>Your team</h2>
      <div className="people">{w.team.map((m) => <PersonCard key={m.id} person={m} from={learner.name} showExpertise />)}</div>
      <h3>Key contacts</h3>
      <div className="people">{w.key_contacts.map((c) => <PersonCard key={c.person.id} person={c.person} reason={c.reason} from={learner.name} />)}</div>
    </> },
  ];
}

export function WelcomeWindow({ open, data, error, onClose, onRetry }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState(0);
  const all = data ? sections(data) : [];

  useEffect(() => {
    const d = ref.current;
    if (open && !d?.open) { setTab(0); d?.showModal(); }
    if (!open && d?.open) d.close();
  }, [open]);
  useEffect(() => { body.current?.scrollTo(0, 0); }, [tab]);

  return (
    <dialog ref={ref} className="welcome" aria-label="About the project" onClose={onClose}>
      <button className="btn close" aria-label="Close" onClick={onClose}><X size={18} aria-hidden /></button>
      <div className="welcome-main">
        <nav aria-label="Welcome sections">
          {all.map((s, i) => <button key={s.title} aria-current={i === tab ? "page" : undefined} onClick={() => setTab(i)}>{s.title}</button>)}
        </nav>
        <div className="welcome-body" ref={body} tabIndex={0}>
          {data ? all[tab].body : error
            ? <p className="error" role="alert">{error} <button className="link" onClick={onRetry}>Try again</button></p>
            : <p className="muted thinking">Preparing your welcome…</p>}
        </div>
      </div>
      <footer>
        {data && tab < all.length - 1 && <button className="btn" onClick={() => setTab(tab + 1)}>Next: {all[tab + 1].title}</button>}
        <button className="btn primary" onClick={onClose}>Start my first week</button>
      </footer>
    </dialog>
  );
}
