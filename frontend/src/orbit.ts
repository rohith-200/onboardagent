import type { Person } from "./contract";
import data from "./fixtures/orbit.json";

// The orbit is not in the API contract, so it is built from data/org/org.json by scripts/make-fixtures.py.
export interface Brief { id: string; name: string; role: string }
export interface OrbitPerson {
  person: Person; relationship: string; why: string;
  word: string; // one-word role shown under the face
  chain: Brief[]; // top of the company down to this person
  reports: Brief[];
}
export interface OrbitTeam {
  name: string; external: boolean; does: string; contributions: string[]; when_to_contact: string;
  contact: Person; reach_via: string | null; reach_via_id: string | null; member_ids: string[];
  tree: (Brief & { depth: number })[]; // managers first, reports indented
}
export type Selection = { kind: "person"; id: string } | { kind: "team"; id: string };

export const orbit = data as { people: OrbitPerson[]; teams: OrbitTeam[] };
export const findPerson = (id: string) => orbit.people.find((p) => p.person.id === id);
export const findTeam = (name: string) => orbit.teams.find((t) => t.name === name);

const labels: Record<string, string> = {
  manager: "Your manager", skip_manager: "Your manager's manager", onboarding_buddy: "Your onboarding buddy", teammate: "Teammate",
  day_to_day: "Day-to-day help", internal_client: "Uses what you build", external_client: "Client",
};
export const relationshipLabel = (r: string) => labels[r] ?? r.replace(/_/g, " ");
