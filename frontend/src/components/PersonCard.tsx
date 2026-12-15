import { Mail, MapPin, Phone } from "lucide-react";
import type { Person } from "../contract";
import { initials, localTime, mailto } from "../lib";

interface Props { person: Person; from: string; reason?: string; topic?: string; showExpertise?: boolean }

export function PersonCard({ person, from, reason, topic, showExpertise }: Props) {
  const time = localTime(person.timezone);
  const place = person.desk ? `${person.office} · desk ${person.desk}` : person.office;
  return (
    <article className="person">
      <div className="person-top">
        <span className="avatar" aria-hidden>{initials(person.name)}</span>
        <div>
          <h4>{person.name}</h4>
          <p className="muted">{person.role} · {person.team}</p>
        </div>
      </div>
      {reason && <p>{reason}</p>}
      {showExpertise && <ul className="chips" aria-label="Expertise">{person.expertise.map((x) => <li key={x}><span className="chip">{x}</span></li>)}</ul>}
      <ul className="contact">
        <li><MapPin size={15} aria-hidden /><span>{place}{time && (showExpertise || !person.desk) ? ` · ${time} local` : ""}</span></li>
        <li><Mail size={15} aria-hidden /><a href={`mailto:${person.email}`}>{person.email}</a></li>
        {person.phone && <li><Phone size={15} aria-hidden /><a href={`tel:${person.phone.replace(/[^+\d]/g, "")}`}>{person.phone}</a></li>}
      </ul>
      <a className="btn" href={mailto(person, from, topic)}>Draft a message</a>
    </article>
  );
}
