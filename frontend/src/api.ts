import type {
  AskResponse, FeedbackResponse, LearnerResponse, Learner, PersonSuggestion, PlanItem, PlanStatus, Rating, Replay, Welcome, WelcomeBack,
} from "./contract";
import askAzure from "./fixtures/ask.json";
import askAutoSend from "./fixtures/ask-auto-send.json";
import learnerJson from "./fixtures/learner.json";
import planJson from "./fixtures/plan.json";
import replayJson from "./fixtures/replay.json";
import welcomeJson from "./fixtures/welcome.json";
import welcomeBackJson from "./fixtures/welcome-back.json";

// The real backend is the default. Sample mode must be switched on.
import { findPerson } from "./orbit";
import { toolGuide } from "./tools";

export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === "true";
const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "http://localhost:8000/api";
const TIMEOUT_MS = 120_000; // the first answer after a restart can be slow

export const NEW_HIRE = {
  id: "sam", name: "Sam Taylor", role: "Software Developer",
  background: "TypeScript developer, new to the Next.js App Router",
};

export class ApiError extends Error {
  constructor(message: string, readonly status = 0) { super(message); }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      ...(body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch (e) {
    const timedOut = e instanceof DOMException && e.name === "TimeoutError";
    throw new ApiError(timedOut ? "That took too long. Please try again." : "Can't reach the backend. Check that it is running, then try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) throw new ApiError(typeof data?.error === "string" ? data.error : `The backend returned an error (${res.status}).`, res.status);
  return data as T;
}

const id = encodeURIComponent;
const real = {
  async learner(learnerId: string): Promise<LearnerResponse> {
    try {
      return await call(`/learner/${id(learnerId)}`);
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 404) throw e;
      await call<Learner>("/learner", { ...NEW_HIRE, id: learnerId });
      return call(`/learner/${id(learnerId)}`);
    }
  },
  welcomeBack: (learnerId: string) => call<WelcomeBack>(`/learner/${id(learnerId)}/welcome-back`),
  welcome: (learnerId: string) => call<Welcome>(`/welcome?learner_id=${id(learnerId)}`),
  ask: (learnerId: string, question: string) => call<AskResponse>("/ask", { learner_id: learnerId, question }),
  feedback: (learnerId: string, messageId: string, rating: Rating) =>
    call<FeedbackResponse>("/feedback", { learner_id: learnerId, message_id: messageId, rating }),
  plan: (learnerId: string) => call<{ items: PlanItem[] }>(`/plan/${id(learnerId)}`),
  setPlanItem: (learnerId: string, itemId: string, status: PlanStatus) =>
    call<PlanItem>(`/plan/${id(learnerId)}/items/${id(itemId)}`, { status }),
  replay: (learnerId: string, topic: string) => call<Replay>(`/replay?learner_id=${id(learnerId)}&topic=${id(topic)}`),
  people: (need: string) => call<{ people: PersonSuggestion[] }>(`/people?need=${id(need)}`),
};

// Sample mode: same shapes, held in memory only, so a reload resets it.
const memory = structuredClone(learnerJson) as LearnerResponse;
const plan = structuredClone(planJson) as { items: PlanItem[] };
let asked = 0;
const reply = async <T,>(data: unknown, ms = 250): Promise<T> => {
  await new Promise((r) => setTimeout(r, ms));
  return structuredClone(data) as T;
};
const today = () => `Day ${memory.learner.day}`;

function toolAnswer(q: string): Omit<AskResponse, "message_id"> | null {
  const source = (label: string, ref: string) => [{ type: "org" as const, label, ref }];
  const tool = toolGuide.tools.filter((t) => q.includes(t.name.toLowerCase())).sort((a, b) => b.name.length - a.name.length)[0]; // "GitHub org" before "Git"
  if (tool) {
    const owner = findPerson(tool.owner.id)?.person;
    const key = tool.key ? `\n\n**Key:** ${tool.key.where}` : "";
    const commands = tool.commands.length ? `\n\n\`\`\`\n${tool.commands.join("\n")}\n\`\`\`` : "";
    return {
      answer: `**Access:** ${tool.how_to_request}.\n\n${tool.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}${commands}${key}\n\n**Check:** ${tool.check}.`,
      sources: source(tool.guide, "org.json#tools"), recalled: [],
      people: owner ? [{ person: owner, reason: `Helps with ${tool.name}` }] : [],
    };
  }
  if (/\bkeys?\b/.test(q)) return { answer: toolGuide.key_rules.map((r) => `- ${r}`).join("\n"), sources: source("Key rules", "org.json#tool_guide"), people: [], recalled: [] };
  if (/\b(tools?|install)\b/.test(q)) {
    const list = [...new Set(toolGuide.tools.map((t) => t.category))].map((c) => `- **${c}:** ${toolGuide.tools.filter((t) => t.category === c).map((t) => t.name).join(", ")}`);
    return { answer: `${list.join("\n")}\n\n${toolGuide.start}`, sources: source("Tool checklist", "org.json#tools"), people: [], recalled: [] };
  }
  return null;
}

const mock: typeof real = {
  learner: () => reply(memory),
  welcomeBack: () => reply(welcomeBackJson),
  welcome: () => reply(welcomeJson),
  ask: (_learnerId, question) => {
    const q = question.toLowerCase();
    const known = /azure/.test(q) && !/set up/.test(q) ? askAzure : /auto|approv|confiden/.test(q) ? askAutoSend : toolAnswer(q);
    memory.memory.push({ label: "Already asked", value: question, when: today() });
    if (known === askAzure) {
      const access = memory.memory.find((f) => f.label === "Access requests");
      if (access) Object.assign(access, { value: "Azure (asked about)", when: today() });
    }
    const answer = known ?? {
      answer: "I only have sample answers right now. Try asking about **tools**, **Azure access** or **auto-sending drafts**.",
      sources: [], people: [], recalled: [],
    };
    return reply({ ...answer, message_id: `m_${++asked}` }, 900);
  },
  feedback: (_learnerId, _messageId, rating) => {
    const learned = rating === "confused" ? "Sam wants simpler, step-by-step explanations" : "This style of answer works for Sam";
    if (!memory.memory.some((f) => f.value === learned)) memory.memory.push({ label: "Learning style", value: learned, when: today() });
    return reply({ ok: true, learned });
  },
  plan: () => reply(plan),
  setPlanItem: (_learnerId, itemId, status) => {
    const item = plan.items.find((i) => i.id === itemId);
    if (!item) return Promise.reject(new ApiError("That plan item no longer exists.", 404));
    item.status = status;
    return reply(item);
  },
  replay: () => reply(replayJson, 500),
  people: () => reply({ people: askAzure.people }),
};

export const api = USE_MOCKS ? mock : real;
