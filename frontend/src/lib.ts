import type { Person } from "./contract";

export const firstName = (name: string) => name.split(" ")[0];
export const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
export const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");

export function localTime(timezone: string): string | null {
  try {
    return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: timezone }).format(new Date());
  } catch {
    return null; // unknown timezone from the backend
  }
}

export function longDate(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

export function mailto(person: Person, from: string, topic?: string): string {
  const subject = topic ? `Question from ${from}: ${topic}` : `Hello from ${from}`;
  const body = `Hi ${firstName(person.name)},\n\nI'm new to the GTM Office team. ${topic ? `I'm looking for help with this: ${topic}` : "I'd like to introduce myself."}\n\nThanks,\n${from}`;
  return `mailto:${person.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
