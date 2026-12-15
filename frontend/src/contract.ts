// Copied from section 6 of the build spec. Frozen: change only by agreement with Person B.
export type SourceType = "file" | "pr" | "commit" | "checkpoint" | "doc" | "org";
export interface Source { type: SourceType; label: string; ref: string; url?: string }

export interface Person {
  id: string; name: string; role: string; team: string;
  expertise: string[];
  owns_tools: string[];
  email: string; phone: string;
  office: string;
  desk?: string;
  timezone: string;
  is_on_my_team: boolean;
}
export interface PersonSuggestion { person: Person; reason: string }
export interface MemoryFact { label: string; value: string; when?: string; source?: Source }

export interface Learner {
  id: string; name: string; role: string; background: string;
  start_date: string;
  day: number;
}

export type PlanStatus = "done" | "in_progress" | "todo";
export interface PlanItem { id: string; day: number; title: string; detail: string; status: PlanStatus; refs: Source[] }
export interface ReplayStep { n: number; title: string; detail: string; kind: "step" | "dead_end"; files: string[] }

export interface Welcome {
  learner: Learner;
  project: {
    name: string;
    about: string;
    expectations: string[];
    current_state: string[];
    long_term_goals: string[];
    hot_now: string[];
  };
  team: Person[];
  key_contacts: PersonSuggestion[];
  sources: Source[];
}

export interface AskResponse {
  message_id: string;
  answer: string;
  sources: Source[];
  people: PersonSuggestion[];
  recalled: MemoryFact[];
}

export interface Replay { checkpoint_id: string; title: string; pr?: Source; steps: ReplayStep[] }

// Inline response shapes from the section 6.2 endpoint table.
export interface LearnerResponse { learner: Learner; memory: MemoryFact[]; graph_path: string[] }
export interface WelcomeBack { message: string; recalled: MemoryFact[]; next_step: string }
export interface FeedbackResponse { ok: true; learned: string }
export type Rating = "helpful" | "confused";
