import { useEffect, useRef, useState, type FormEvent } from "react";
import { BookOpen, Brain } from "lucide-react";
import Markdown from "react-markdown";
import { api } from "../api";
import type { AskResponse, MemoryFact, Rating, WelcomeBack } from "../contract";
import { errorText } from "../lib";
import { findPerson } from "../orbit";
import { asksAboutTools, toolsIn } from "../tools";
import { PersonCard } from "./PersonCard";
import { Sources } from "./Sources";

interface Turn { key: number; question: string; answer?: AskResponse; error?: string; rating?: Rating; learned?: string; ratingError?: string }
interface Props { asked: { text: string } | null; learnerId: string; learnerName: string; welcomeBack: WelcomeBack | null; welcomeError: string | null; onMemoryChange: () => void; onReplay: (topic: string) => void; onLocate: (personId: string) => void; onGuide: (tool: string | null) => void }

function Recalled({ facts, when }: { facts: MemoryFact[]; when: string }) {
  if (!facts.length) return null;
  return (
    <details className="recalled">
      <summary><Brain size={15} aria-hidden />Recalled from {when} · {facts.length} {facts.length === 1 ? "memory" : "memories"}</summary>
      <ul>{facts.map((f, i) => <li key={i}><strong>{f.label}:</strong> {f.value}{f.when && ` (${f.when})`}</li>)}</ul>
    </details>
  );
}

// The chat stays brief; the full steps and commands open in the center panel.
function GuideLinks({ question, onGuide }: { question: string; onGuide: (tool: string | null) => void }) {
  const named = toolsIn(question).slice(0, 3);
  if (!named.length && !asksAboutTools(question)) return null;
  return (
    <div className="guide-links">
      {named.map((t) => <button key={t.name} className="btn" onClick={() => onGuide(t.name)}><BookOpen size={16} aria-hidden />Open the {t.name} guide</button>)}
      {!named.length && <button className="btn" onClick={() => onGuide(null)}><BookOpen size={16} aria-hidden />See all tool guides</button>}
    </div>
  );
}

const starters = ["Which tools do I need?", "I need access to the Azure account", "Can I auto-send drafts when confidence is high?"];

export function Chat({ asked, learnerId, learnerName, welcomeBack, welcomeError, onMemoryChange, onReplay, onLocate, onGuide }: Props) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const busy = turns.some((t) => !t.answer && !t.error);
  const nextKey = useRef(0);
  const log = useRef<HTMLDivElement>(null);
  const update = (key: number, patch: Partial<Turn>) => setTurns((all) => all.map((t) => (t.key === key ? { ...t, ...patch } : t)));

  // Bring the newest question to the top so a long answer is read from its start.
  useEffect(() => {
    const last = log.current?.querySelector<HTMLElement>(".turn:last-of-type");
    if (last && log.current) log.current.scrollTo({ top: last.offsetTop - log.current.offsetTop, behavior: "auto" });
  }, [turns.length, busy]);

  async function send(question: string, retryKey?: number) {
    const q = question.trim();
    if (!q || busy) return;
    const key = retryKey ?? nextKey.current++;
    if (retryKey === undefined) { setTurns((all) => [...all, { key, question: q }]); setText(""); } else update(key, { error: undefined });
    try {
      update(key, { answer: await api.ask(learnerId, q) });
      onMemoryChange();
    } catch (e) {
      update(key, { error: errorText(e) });
    }
  }

  // A question sent from another view, such as My tools.
  useEffect(() => {
    if (!asked) return;
    log.current?.scrollIntoView({ block: "center" });
    void send(asked.text);
  }, [asked]);

  async function rate(turn: Turn, rating: Rating) {
    update(turn.key, { rating, ratingError: undefined });
    try {
      const { learned } = await api.feedback(learnerId, turn.answer!.message_id, rating);
      update(turn.key, { learned });
      onMemoryChange();
    } catch (e) {
      update(turn.key, { rating: undefined, ratingError: errorText(e) });
    }
  }

  const submit = (e: FormEvent) => { e.preventDefault(); void send(text); };

  return (
    <section className="panel chat" aria-label="Chat with Hola">
      <div className="log" ref={log} aria-live="polite">
        <div className="bubble">
          {welcomeError ? <p className="error">{welcomeError}</p> : welcomeBack ? (
            <>
              <Recalled facts={welcomeBack.recalled} when="yesterday" />
              <p>{welcomeBack.message}</p>
              {welcomeBack.next_step && <p className="next"><strong>Next step:</strong> {welcomeBack.next_step}</p>}
            </>
          ) : <p className="muted">Remembering where you left off…</p>}
        </div>
        {!turns.length && <div className="starters">{starters.map((s) => <button key={s} className="btn" onClick={() => void send(s)}>{s}</button>)}</div>}
        {turns.map((t) => (
          <div key={t.key} className="turn">
            <p className="question">{t.question}</p>
            {!t.answer && !t.error && <p className="bubble muted thinking">Thinking…</p>}
            {t.error && <p className="bubble error" role="alert">{t.error} <button className="link" onClick={() => void send(t.question, t.key)}>Try again</button></p>}
            {t.answer && (
              <div className="bubble">
                <Recalled facts={t.answer.recalled} when="earlier" />
                <div className="md"><Markdown>{t.answer.answer}</Markdown></div>
                <GuideLinks question={t.question} onGuide={onGuide} />
                <Sources items={t.answer.sources} />
                <div className="row">
                  <button className="btn" aria-pressed={t.rating === "helpful"} disabled={!!t.rating} onClick={() => void rate(t, "helpful")}>Helpful</button>
                  <button className="btn" aria-pressed={t.rating === "confused"} disabled={!!t.rating} onClick={() => void rate(t, "confused")}>Still confused</button>
                </div>
                {t.learned && <p className="learned">Remembered: {t.learned}</p>}
                {t.ratingError && <p className="error" role="alert">{t.ratingError}</p>}
                {t.answer.people.length > 0 && (
                  <div className="helpers">
                    <h3>Who can help</h3>
                    {t.answer.people.map((p) => <PersonCard key={p.person.id} person={p.person} reason={p.reason} from={learnerName} topic={t.question} onLocate={findPerson(p.person.id) && (() => onLocate(p.person.id))} />)}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      <form className="ask" onSubmit={submit}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about the code, the team or access" aria-label="Your question" />
        <button className="btn primary" disabled={busy || !text.trim()}>Ask</button>
        <button type="button" className="btn" onClick={() => onReplay(text.trim())}>Replay a senior</button>
      </form>
    </section>
  );
}
