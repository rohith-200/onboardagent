import { Check, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { findPerson, findTeam, orbit, relationshipLabel, type Selection } from "../orbit";
import { Face } from "./Face";
import { PersonCard } from "./PersonCard";

interface Props { selected: Selection; from: string; onSelect: (s: Selection) => void; onClose: () => void }

export function OrbitDetail({ selected, from, onSelect, onClose }: Props) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.scrollIntoView({ block: "nearest" }); ref.current?.scrollTo(0, 0); }, [selected]);
  const link = selected.kind === "person" ? findPerson(selected.id) : undefined;
  const team = selected.kind === "team" ? findTeam(selected.id) : undefined;
  const ownTeam = link && orbit.teams.find((t) => t.member_ids.includes(link.person.id));
  const members = team?.member_ids.map(findPerson).filter((p) => !!p) ?? [];

  return (
    <section className="panel detail" ref={ref} aria-live="polite" aria-label="Orbit details">
      <button className="btn close" aria-label="Close details" onClick={onClose}><X size={18} aria-hidden /></button>
      {link && (
        <>
          <p className="kicker">{relationshipLabel(link.relationship)}</p>
          <PersonCard person={link.person} reason={link.why} from={from} showExpertise />
          {ownTeam && <button className="link" onClick={() => onSelect({ kind: "team", id: ownTeam.name })}>See what {ownTeam.name} does</button>}
        </>
      )}
      {team && (
        <>
          <p className="kicker">{team.external ? "Client" : "Team you work with"}</p>
          <h2>{team.name}</h2>
          <p>{team.does}.</p>
          <h3>Major contributions</h3>
          <ul className="wins">{team.contributions.map((c) => <li key={c}><Check size={15} aria-hidden />{c}</li>)}</ul>
          <h3>When to contact them</h3>
          <p>{team.when_to_contact}.</p>
          <h3>{members.length ? "Who you know there" : "How to reach them"}</h3>
          {members.map((m) => (
            <button key={m.person.id} className="mini" onClick={() => onSelect({ kind: "person", id: m.person.id })}>
              <Face id={m.person.id} size={38} /><span><strong>{m.person.name}</strong><br />{m.person.role}</span>
            </button>
          ))}
          {!members.length && <p>{team.contact.name}, {team.contact.role}.</p>}
          {team.reach_via_id && <p>Go through <button className="link inline" onClick={() => onSelect({ kind: "person", id: team.reach_via_id! })}>{team.reach_via}</button> first.</p>}
        </>
      )}
    </section>
  );
}
