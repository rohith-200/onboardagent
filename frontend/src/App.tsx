import { useCallback, useEffect, useState } from "react";
import { Brain, GitBranch, MessageSquare, Orbit as OrbitIcon } from "lucide-react";
import { api, NEW_HIRE, USE_MOCKS } from "./api";
import { Chat } from "./components/Chat";
import { Face } from "./components/Face";
import { MemoryPanel } from "./components/MemoryPanel";
import { Orbit } from "./components/Orbit";
import { OrbitDetail } from "./components/OrbitDetail";
import { PlanPanel } from "./components/PlanPanel";
import { ReplayCard, type ReplayState } from "./components/ReplayCard";
import { WelcomeWindow } from "./components/WelcomeWindow";
import type { LearnerResponse, PlanItem, PlanStatus, Welcome, WelcomeBack } from "./contract";
import { errorText, firstName } from "./lib";
import type { Selection } from "./orbit";

interface Loaded<T> { data: T | null; error: string | null }
const empty = { data: null, error: null };
const learnerId = NEW_HIRE.id;
const seenKey = `welcome:${learnerId}`;
const welcomeSeen = () => { try { return localStorage.getItem(seenKey) === "seen"; } catch { return false; } };

export default function App() {
  const [learner, setLearner] = useState<Loaded<LearnerResponse>>(empty);
  const [welcome, setWelcome] = useState<Loaded<Welcome>>(empty);
  const [recap, setRecap] = useState<Loaded<WelcomeBack>>(empty);
  const [plan, setPlan] = useState<Loaded<PlanItem[]>>(empty);
  const [replay, setReplay] = useState<ReplayState>({ loading: false, data: null, error: null });
  const [showWelcome, setShowWelcome] = useState(() => !welcomeSeen());
  const [view, setView] = useState<"chat" | "orbit">("chat");
  const [selected, setSelected] = useState<Selection | null>(null);

  // A failed refresh keeps what is already on screen and adds the error.
  const loadLearner = useCallback(async () => {
    try { setLearner({ data: await api.learner(learnerId), error: null }); return true; }
    catch (e) { setLearner((s) => ({ ...s, error: errorText(e) })); return false; }
  }, []);
  const loadWelcome = useCallback(async () => {
    setWelcome(empty);
    try { setWelcome({ data: await api.welcome(learnerId), error: null }); } catch (e) { setWelcome({ data: null, error: errorText(e) }); }
  }, []);
  const loadPlan = useCallback(async () => {
    setPlan(empty);
    try { setPlan({ data: (await api.plan(learnerId)).items, error: null }); } catch (e) { setPlan({ data: null, error: errorText(e) }); }
  }, []);
  const loadRecap = useCallback(async () => {
    try { setRecap({ data: await api.welcomeBack(learnerId), error: null }); } catch (e) { setRecap({ data: null, error: errorText(e) }); }
  }, []);
  // The learner must exist before anything else can load.
  const loadAll = useCallback(async () => {
    if (await loadLearner()) { void loadWelcome(); void loadPlan(); void loadRecap(); }
    else {
      const error = "Couldn't load your profile.";
      setWelcome({ data: null, error }); setPlan({ data: null, error }); setRecap({ data: null, error });
    }
  }, [loadLearner, loadWelcome, loadPlan, loadRecap]);
  useEffect(() => { void loadAll(); }, [loadAll]);

  async function toggle(item: PlanItem, status: PlanStatus) {
    try {
      const changed = await api.setPlanItem(learnerId, item.id, status);
      setPlan((s) => ({ data: s.data?.map((i) => (i.id === changed.id ? changed : i)) ?? null, error: null }));
      void loadLearner();
    } catch (e) { setPlan((s) => ({ ...s, error: errorText(e) })); }
  }
  async function loadReplay(topic = "") {
    setSelected(null);
    setReplay({ loading: true, data: null, error: null });
    requestAnimationFrame(() => document.getElementById("replay")?.scrollIntoView({ block: "nearest" }));
    try { setReplay({ loading: false, data: await api.replay(learnerId, topic || "how the outbox was built"), error: null }); void loadLearner(); }
    catch (e) { setReplay({ loading: false, data: null, error: errorText(e) }); }
  }
  function closeWelcome() {
    setShowWelcome(false);
    try { localStorage.setItem(seenKey, "seen"); } catch { /* the window can still be closed without storage */ }
  }

  const me = learner.data?.learner;
  const name = me?.name ?? NEW_HIRE.name;
  const retry = () => void (learner.data ? loadPlan() : loadAll());
  return (
    <>
      <header className="top">
        <span className="logo"><GitBranch size={20} aria-hidden />OnboardAgent</span>
        <span className="muted small">Onboarding to rohith-200/GTM-Office</span>
        <span className="spacer" />
        <span className="pill"><Brain size={14} aria-hidden />{USE_MOCKS ? "Sample memory" : "Cognee memory restored"} · {learner.data?.memory.length ?? 0} facts</span>
        <button className="btn" onClick={() => setShowWelcome(true)}>About the project</button>
        <span className="me"><span className="avatar"><Face id={learnerId} size={38} /></span>{firstName(name)}{me && ` · Day ${me.day}`}</span>
      </header>
      <main className={view === "orbit" ? "wide" : undefined}>
        <div className="side plan-side" hidden={view === "orbit"}><PlanPanel items={plan.data} error={plan.error} onToggle={(i, s) => void toggle(i, s)} onRetry={retry} /></div>
        <div className="stage">
          <div className="views" role="group" aria-label="Choose a view">
            <button className="btn" aria-pressed={view === "chat"} onClick={() => { setView("chat"); setSelected(null); }}><MessageSquare size={16} aria-hidden />Ask</button>
            <button className="btn" aria-pressed={view === "orbit"} onClick={() => setView("orbit")}><OrbitIcon size={16} aria-hidden />My orbit</button>
          </div>
          {/* Chat stays mounted so the conversation survives a look at the orbit. */}
          <div className="stage-body" hidden={view !== "chat"}>
            <Chat learnerId={learnerId} learnerName={name} welcomeBack={recap.data} welcomeError={recap.error} onMemoryChange={() => void loadLearner()} onReplay={(t) => void loadReplay(t)}
              onLocate={(id) => { setSelected({ kind: "person", id }); setView("orbit"); }} />
          </div>
          {view === "orbit" && (
            <section className="panel orbit-panel" aria-labelledby="orbit-title">
              <div className="orbit-head">
                <h2 id="orbit-title">{firstName(name)}'s orbit</h2>
                <p className="muted small">Closest: your team. Next: people you work with in other teams. Outside: the teams themselves. Select anyone for details.</p>
              </div>
              <Orbit learnerId={learnerId} learnerName={name} selected={selected} onSelect={setSelected} />
              <p className="muted small">People and teams are fictional demo data.</p>
            </section>
          )}
        </div>
        <div className="side">
          {selected && <OrbitDetail selected={selected} from={name} onSelect={setSelected} onClose={() => setSelected(null)} />}
          <MemoryPanel data={learner.data} error={learner.error} onRetry={() => void loadAll()} />
          <ReplayCard state={replay} onLoad={() => void loadReplay()} />
        </div>
      </main>
      <WelcomeWindow open={showWelcome} data={welcome.data} error={welcome.error} onClose={closeWelcome} onRetry={() => void (learner.data ? loadWelcome() : loadAll())} />
    </>
  );
}
