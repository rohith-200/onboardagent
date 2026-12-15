import { Building2, Users } from "lucide-react";
import type { CSSProperties } from "react";
import { firstName } from "../lib";
import { orbit, relationshipLabel, type Selection } from "../orbit";
import { Face } from "./Face";

interface Props { learnerId: string; learnerName: string; selected: Selection | null; onSelect: (s: Selection) => void }
interface Point { x: number; y: number }

// Each ring is an ellipse, in percent of the map, so it fills wide and tall screens alike.
const rings = { core: { x: 16, y: 18 }, cross: { x: 29.5, y: 31.5 }, teams: { x: 43, y: 43.5 } };
const at = (ring: Point, turn: number): Point => ({ x: 50 + ring.x * Math.sin(turn * 2 * Math.PI), y: 50 - ring.y * Math.cos(turn * 2 * Math.PI) });
const place = (p: Point): CSSProperties => ({ left: `${p.x}%`, top: `${p.y}%` });

const core = orbit.people.filter((p) => p.person.is_on_my_team);
const cross = orbit.people.filter((p) => !p.person.is_on_my_team);
const spots = new Map<string, Point>();
core.forEach((p, i) => spots.set(p.person.id, at(rings.core, i / core.length)));
cross.forEach((p, i) => spots.set(p.person.id, at(rings.cross, (i + 0.5) / cross.length)));
orbit.teams.forEach((t, i) => spots.set(t.name, at(rings.teams, i / orbit.teams.length)));

export function Orbit({ learnerId, learnerName, selected, onSelect }: Props) {
  const team = selected?.kind === "team" ? orbit.teams.find((t) => t.name === selected.id) : undefined;
  // Who connects the new hire to the selected team: its members in the orbit, or whoever makes the introduction.
  const bridges = team ? (team.member_ids.length ? team.member_ids : team.reach_via_id ? [team.reach_via_id] : []) : [];
  const you = { x: 50, y: 50 };
  const lines: [Point, Point][] = [];
  if (selected?.kind === "person") lines.push([you, spots.get(selected.id)!]);
  for (const id of bridges) lines.push([you, spots.get(id)!], [spots.get(id)!, spots.get(team!.name)!]);

  const person = ({ person: p, relationship }: (typeof orbit.people)[number]) => {
    const on = selected?.kind === "person" && selected.id === p.id;
    return (
      <li key={p.id} style={place(spots.get(p.id)!)}>
        <button className={`star${bridges.includes(p.id) ? " bridge" : ""}`} aria-pressed={on} aria-label={`${p.name}, ${p.role}, ${relationshipLabel(relationship)}`} title={`${p.name} · ${p.role}`} onClick={() => onSelect({ kind: "person", id: p.id })}>
          <Face id={p.id} />
          <span>{firstName(p.name)}</span>
        </button>
      </li>
    );
  };

  return (
    <div className="orbit">
      <svg className="orbit-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {Object.values(rings).map((r) => <ellipse key={r.x} cx="50" cy="50" rx={r.x} ry={r.y} />)}
        {lines.map(([a, b], i) => <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />)}
      </svg>
      <div className="you" style={place(you)}><Face id={learnerId} size={60} /><strong>{firstName(learnerName)}</strong></div>
      <ul aria-label="Your team">{core.map(person)}</ul>
      <ul aria-label="People you work with directly in other teams">{cross.map(person)}</ul>
      <ul aria-label="Teams you work with">
        {orbit.teams.map((t) => (
          <li key={t.name} style={place(spots.get(t.name)!)}>
            <button className={`planet${t.external ? " external" : ""}`} aria-pressed={team === t} aria-label={`${t.name}, ${t.external ? "client" : "team"}`} onClick={() => onSelect({ kind: "team", id: t.name })}>
              {t.external ? <Building2 size={16} aria-hidden /> : <Users size={16} aria-hidden />}
              <span>{t.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
