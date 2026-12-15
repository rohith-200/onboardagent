import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import { ArrowRight, BookOpen, BrainCircuit, Check, ChevronRight, Circle, GitBranch, Mail, MessageSquare, Play, Send, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { api, NEW_HIRE, USE_MOCKS } from "./api";
import type { AskResponse, LearnerResponse, PersonSuggestion, PlanItem, Rating, Replay, Source, Welcome, WelcomeBack } from "./contract";

const learnerId = NEW_HIRE.id;
const errorText = (e: unknown) => e instanceof Error ? e.message : "Something went wrong. Please try again.";
const initials = (name: string) => name.split(" ").map(n => n[0]).slice(0, 2).join("");
const localTime = (timezone: string) => {
  try { return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZone: timezone }).format(new Date()); }
  catch { return timezone; }
};

function Sources({ sources }: { sources: Source[] }) {
  return <div className="sources">{sources.map((s, i) => s.url && /^https?:\/\//.test(s.url)
    ? <a key={i} href={s.url} target="_blank" rel="noreferrer"><BookOpen size={12} />{s.label}</a>
    : <span key={i} title={s.ref}><BookOpen size={12} />{s.label}</span>)}</div>;
}

function Contact({ suggestion }: { suggestion: PersonSuggestion }) {
  const { person: p, reason } = suggestion;
  return <article className="contact"><div className="contact-top"><span className="avatar">{initials(p.name)}</span><div><strong>{p.name}</strong><small>{p.role} · {p.team}</small></div></div>
    <p>{reason}</p><small>{p.office}{p.desk ? ` · Desk ${p.desk}` : ` · ${localTime(p.timezone)} local`}</small>
    <div className="contact-links"><a href={`mailto:${p.email}`}>{p.email}</a><a href={`tel:${p.phone.replace(/[^+\d]/g, "")}`}>{p.phone}</a></div>
    <a className="draft" href={`mailto:${p.email}?subject=${encodeURIComponent("GTM Office onboarding question")}&body=${encodeURIComponent(`Hi ${p.name.split(" ")[0]},\n\nI'm Sam, a new developer on GTM Office. ${reason}. Could you help me with the next steps?\n\nThanks,\nSam`)}`}><Mail size={14} />Draft a message</a>
  </article>;
}

const tabs = ["Welcome", "About the project", "What's expected", "Where we are now", "Long-term goals", "Hot right now", "Your team"];

function WelcomeModal({ welcome, close }: { welcome: Welcome; close: () => void }) {
  const [tab, setTab] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const project = welcome.project;
  const list = [[], [], project.expectations, project.current_state, project.long_term_goals, project.hot_now][tab];
  return <dialog ref={dialogRef} className="welcome-dialog" onCancel={close} aria-labelledby="welcome-title"><div className="modal-header"><span className="eyebrow">YOUR STARTING POINT</span><button aria-label="Close welcome" onClick={close}><X size={20} /></button></div>
    <div className="modal-layout"><nav aria-label="Project introduction">{tabs.map((title, i) => <button key={title} onClick={() => setTab(i)} aria-current={i === tab ? "page" : undefined}><span>0{i + 1}</span>{title}<ChevronRight size={14} /></button>)}</nav>
      <section className="modal-content"><h1 id="welcome-title">{tab === 0 ? `Welcome, ${welcome.learner.name.split(" ")[0]}.` : tabs[tab]}</h1>
        {tab === 0 && <><p className="intro">A new codebase. A few familiar faces. A clear place to start.</p><p>Your personal guide to {project.name} connects the code, the people, and what you've already learned.</p><p className="muted">Started {welcome.learner.start_date} · {welcome.learner.role}</p></>}
        {tab === 1 && <><p className="intro">{project.about}</p><Sources sources={welcome.sources} /></>}
        {list && tab > 1 && <ul className="welcome-list">{list.map(item => <li key={item}><Check size={17} />{item}</li>)}</ul>}
        {tab === 6 && <><p className="muted">Your immediate team</p><div className="team-grid">{welcome.team.map(p => <article className="team-card" key={p.id}><span className="avatar">{initials(p.name)}</span><strong>{p.name}</strong><small>{p.role}</small><p>{p.expertise.join(" · ")}</p><small>{p.office} · {localTime(p.timezone)}</small></article>)}</div><h3>Key contacts</h3><div className="team-grid">{welcome.key_contacts.map(s => <Contact key={s.person.id} suggestion={s} />)}</div><small>All directory contacts are fictional demo data.</small></>}
      </section></div><footer className="modal-footer"><span>Make your first week a little clearer.</span><button className="primary" onClick={close}>Start my first week<ArrowRight size={16} /></button></footer>
  </dialog>;
}

interface Message { question: string; response: AskResponse; rating?: Rating; feedback?: string; error?: string; pending?: boolean }

export default function App() {
  const [learner, setLearner] = useState<LearnerResponse>();
  const [welcome, setWelcome] = useState<Welcome>();
  const [recap, setRecap] = useState<WelcomeBack>();
  const [plan, setPlan] = useState<PlanItem[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [showWelcome, setShowWelcome] = useState(false);
  const [replay, setReplay] = useState<Replay>();
  const [replayBusy, setReplayBusy] = useState(false);
  const [replayError, setReplayError] = useState("");
  const [savingItems, setSavingItems] = useState<string[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  async function load() {
    setLoading(true); setError("");
    try {
      const l = await api.learner(learnerId); setLearner(l);
      const results = await Promise.allSettled([api.welcome(learnerId), api.welcomeBack(learnerId), api.plan(learnerId)]);
      const [w, r, p] = results;
      if (w.status === "fulfilled") { setWelcome(w.value); try { setShowWelcome(localStorage.getItem(`welcome:${learnerId}`) !== "seen"); } catch { setShowWelcome(true); } }
      if (r.status === "fulfilled") setRecap(r.value);
      if (p.status === "fulfilled") setPlan(p.value.items);
      const failures = results.filter(r => r.status === "rejected");
      if (failures.length) setError(failures.map(r => errorText(r.reason)).join(" "));
    } catch (e) { setError(errorText(e)); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages, busy]);
  const refreshMemory = async () => { try { setLearner(await api.learner(learnerId)); } catch (e) { setError(errorText(e)); } };
  function closeWelcome() { setShowWelcome(false); try { localStorage.setItem(`welcome:${learnerId}`, "seen"); } catch { /* Welcome can still be dismissed without storage. */ } }

  async function ask(e: FormEvent) {
    e.preventDefault(); const text = question.trim(); if (!text || busy) return;
    setBusy(true); setError(""); setQuestion("");
    try { const response = await api.ask(learnerId, text); setMessages(m => [...m, { question: text, response }]); await refreshMemory(); }
    catch (e) { setError(errorText(e)); setQuestion(text); }
    finally { setBusy(false); }
  }
  async function rate(messageId: string, rating: Rating) {
    const update = (values: Partial<Message>) => setMessages(m => m.map(item => item.response.message_id === messageId ? { ...item, ...values } : item));
    update({ pending: true, error: undefined });
    try { const result = await api.feedback(learnerId, messageId, rating); update({ rating, feedback: result.learned }); await refreshMemory(); }
    catch (e) { update({ error: errorText(e) }); }
    finally { update({ pending: false }); }
  }
  async function toggleItem(item: PlanItem) {
    setSavingItems(ids => [...ids, item.id]); setError("");
    try { const changed = await api.setPlanItem(learnerId, item.id, item.status === "done" ? "todo" : "done"); setPlan(p => p.map(i => i.id === changed.id ? changed : i)); await refreshMemory(); }
    catch (e) { setError(errorText(e)); }
    finally { setSavingItems(ids => ids.filter(id => id !== item.id)); }
  }
  async function openReplay() {
    setReplayBusy(true); setReplayError("");
    try { setReplay(await api.replay(learnerId, question.trim() || "How the outbox was built")); }
    catch (e) { setReplayError(errorText(e)); }
    finally { setReplayBusy(false); }
  }
  const done = plan.filter(i => i.status === "done").length;
  return <><header className="app-header"><a className="brand" href="/"><span className="brand-icon"><GitBranch size={20} /></span>OnboardAgent<span className="brand-dot">.</span></a><span className="repo-label">Onboarding to <strong>rohith-200/GTM-Office</strong></span><div className="header-actions"><span className="memory-status"><span />{USE_MOCKS ? "Sample memory" : "Cognee memory"} · {learner?.memory.length ?? 0} facts</span><button disabled={!welcome} onClick={() => setShowWelcome(true)}><BookOpen size={15} />About the project</button><span className="user-avatar">ST</span><span className="user-label">{learner?.learner.name.split(" ")[0] ?? "Sam"}<small>Day {learner?.learner.day ?? "—"}</small></span></div></header>
    <main className="workspace"><aside className="plan-panel"><div className="eyebrow">YOUR ROADMAP</div><h2>Your first week</h2><p className="muted">One step closer to your first PR.</p><div className="progress-label"><span>{done} of {plan.length} completed</span><strong>{plan.length ? Math.round(done / plan.length * 100) : 0}%</strong></div><progress value={done} max={plan.length || 1} aria-label="First week progress" />
      {loading && <p role="status">Loading your plan…</p>}{[...new Set(plan.map(i => i.day))].sort((a, b) => a - b).map(day => <section className="plan-day" key={day}><h3>DAY {day}{day === learner?.learner.day && <span>TODAY</span>}</h3>{plan.filter(i => i.day === day).map(item => <div className={`plan-item ${item.status}`} key={item.id}><label><input type="checkbox" checked={item.status === "done"} disabled={savingItems.includes(item.id)} onChange={() => void toggleItem(item)} /><span className="status-circle">{item.status === "done" ? <Check size={12} /> : item.status === "in_progress" ? <Circle size={8} fill="currentColor" /> : null}</span><strong>{item.title}</strong></label><p>{item.detail}</p>{item.status === "in_progress" && <Sources sources={item.refs} />}</div>)}</section>)}<div className="sidebar-note"><GitBranch size={18} /><p>Small steps. Real context.<br />Your first contribution starts here.</p></div></aside>
      <section className="chat-panel"><div className="chat-heading"><div><span className="eyebrow">YOUR ONBOARDING MENTOR</span><h1>A little context goes a long way.</h1><p className="muted">Ask about the code, the decisions, or who to turn to.</p></div><span className="mentor-symbol"><BrainCircuit size={25} /></span></div>
        <div className="conversation" aria-live="polite">{recap && <article className="answer recap"><div className="answer-heading"><span className="mini-logo"><GitBranch size={16} /></span><strong>OnboardAgent</strong><small>Picking up where you left off</small></div><span className="memory-chip"><BrainCircuit size={13} />Recalled from yesterday · {recap.recalled.length} memories</span><p>{recap.message}</p><div className="next-step"><ArrowRight size={15} /><span>{recap.next_step}</span></div></article>}
          {messages.map(m => <div key={m.response.message_id}><div className="question"><span className="user-avatar">ST</span><p>{m.question}</p></div><article className="answer"><div className="answer-heading"><span className="mini-logo"><GitBranch size={16} /></span><strong>OnboardAgent</strong></div>{m.response.recalled.length > 0 && <span className="memory-chip" title={m.response.recalled.map(f => `${f.label}: ${f.value}`).join("\n")}><BrainCircuit size={13} />Recalled from earlier · {m.response.recalled.length} memories</span>}<ReactMarkdown>{m.response.answer}</ReactMarkdown><Sources sources={m.response.sources} /><div className="feedback"><button disabled={m.pending} aria-pressed={m.rating === "helpful"} onClick={() => void rate(m.response.message_id, "helpful")}><ThumbsUp size={14} />Helpful</button><button disabled={m.pending} aria-pressed={m.rating === "confused"} onClick={() => void rate(m.response.message_id, "confused")}><ThumbsDown size={14} />Still confused</button></div>{m.feedback && <p className="feedback-note" role="status">{m.feedback}</p>}{m.error && <p className="error" role="alert">{m.error}</p>}{m.response.people.length > 0 && <><h3 className="who-heading">WHO CAN HELP</h3><div className="contacts">{m.response.people.map(s => <Contact key={s.person.id} suggestion={s} />)}</div></>}</article></div>)}
          {busy && <p className="thinking" role="status"><BrainCircuit size={17} />Thinking… finding the right context.</p>}<div ref={endRef} /></div>
        <div className="composer-area">{error && <div className="error" role="alert">{error}<button onClick={() => void load()} disabled={loading}>Retry loading</button></div>}{!messages.length && <div className="suggestions"><button onClick={() => setQuestion("Can I auto-send drafts when confidence is high?")}>Can I auto-send drafts?</button><button onClick={() => setQuestion("I need Azure access")}>I need Azure access<ArrowRight size={13} /></button></div>}<form className="composer" onSubmit={ask}><label className="sr-only" htmlFor="question">Ask your onboarding mentor</label><textarea id="question" rows={2} placeholder="What would you like to understand?" value={question} onChange={e => setQuestion(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} /><div className="composer-actions"><button type="button" disabled={replayBusy} onClick={() => void openReplay()}><Play size={14} />Replay a senior</button><button className="primary" disabled={busy || !question.trim()} type="submit">{busy ? "Thinking…" : "Ask"}<Send size={15} /></button></div></form><p className="composer-note">Grounded in your codebase. Connected to your people.{USE_MOCKS && " Sample mode · changes reset on reload."}</p></div>
      </section><aside className="context-panel"><section className="memory-panel"><div className="panel-title"><BrainCircuit size={19} /><h2>A memory that grows.</h2></div><p className="muted">What OnboardAgent remembers about {learner?.learner.name.split(" ")[0] ?? "Sam"}.</p><span className="small-tag">{USE_MOCKS ? "SAMPLE DATA" : "COGNEE MEMORY"}</span><dl>{learner?.memory.map((f, i) => <div key={i}><dt>{f.label}<small>{f.when}</small></dt><dd>{f.value}</dd></div>)}</dl>{!!learner?.graph_path.length && <div className="graph-path"><span className="eyebrow">CONNECTED CONTEXT</span><div>{learner.graph_path.map((node, i) => <span key={i}>{i > 0 && <ChevronRight size={12} />}<code>{node}</code></span>)}</div></div>}</section>
        <section className="replay-panel"><span className="replay-icon"><Play size={17} /></span><h2>Replay a senior</h2><p className="muted">See how a teammate worked through a real decision. Wrong turns included.</p>{!replay && <button className="replay-button" disabled={replayBusy} onClick={() => void openReplay()}>{replayBusy ? "Loading replay…" : "Explore a checkpoint"}<ArrowRight size={16} /></button>}{replayError && <p className="error" role="alert">{replayError}</p>}{replay && <><h3>{replay.title}</h3>{replay.checkpoint_id === "cp_REPLACE_ME" && <p className="memory-chip">Sample replay · real checkpoint pending</p>}{replay.pr && <Sources sources={[replay.pr]} />}<ol className="replay-steps">{replay.steps.map(step => <li key={step.n} className={step.kind}><span>{step.n}</span><div>{step.kind === "dead_end" && <small>Tried, then dropped</small>}<strong>{step.title}</strong><p>{step.detail}</p>{step.files.map(file => <code key={file}>{file}</code>)}</div></li>)}</ol></>}</section><div className="powered"><MessageSquare size={14} />Context today. Confidence tomorrow.</div></aside></main>
    {showWelcome && welcome && <WelcomeModal welcome={welcome} close={closeWelcome} />}
  </>;
}
