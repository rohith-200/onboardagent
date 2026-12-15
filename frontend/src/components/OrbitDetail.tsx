import { Check, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { findPerson, findTeam, orbit, relationshipLabel, type Brief, type Selection } from "../orbit";
import { toolsOwnedBy } from "../tools";
import { Face } from "./Face";
import { PersonCard } from "./PersonCard";

interface Props { selected: Selection; from: string; onSelect: (s: Selection) => void; onClose: () => void; onTool: (name: string) => void }

// An indented list of people, managers above their reports. People in the orbit can be opened from here.
function Ladder({ rows, current, onSelect }: { rows: (Brief & { depth: number })[]; current?: string; onSelect: (s: Selection) => void }) {
  return (
    <ol className="ladder">
      {rows.map((p) => (
        <li key={p.id} style={{ marginLeft: p.depth * 16 }} className={p.depth ? "below" : undefined} aria-current={p.id === current ? "true" : undefined}>
          {p.id !== current && findPerson(p.id) ? <button className="link" onClick={() => onSelect({ kind: "person", id: p.id })}>{p.name}</button> : <strong>{p.name}</strong>}
          <span className="muted small">{p.role}</span>
        </li>
      ))}
    </ol>
  );
}

export function OrbitDetail({ selected, from, onSelect, onClose, onTool }: Props) {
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
          {toolsOwnedBy(link.person.id).length > 0 && <>
            <h3>Tools they look after</h3>
            <div className="row">{toolsOwnedBy(link.person.id).map((t) => <button key={t.name} className="btn" onClick={() => onTool(t.name)}>{t.name}</button>)}</div>
          </>}
          <h3>Reporting line</h3>
          <Ladder current={link.person.id} onSelect={onSelect}
            rows={[...link.chain.map((p, depth) => ({ ...p, depth })), ...link.reports.map((p) => ({ ...p, depth: link.chain.length }))]} />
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
          <h3>Who leads whom</h3>
          <Ladder rows={team.tree} onSelect={onSelect} />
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
