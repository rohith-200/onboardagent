import type { Lead, Message, Stage } from "@/contract/types";

/** Board/column order. "snoozed" sits after the open stages and before the closed ones. */
export const STAGES: Stage[] = ["matched", "contacted", "replied", "meeting_booked", "snoozed", "closed_won", "closed_lost"];

/** Open, unscheduled conversations a rep can park for later. */
const SNOOZABLE_FROM: Stage[] = ["matched", "contacted", "replied"];
/** Where a snoozed lead may go when the rep picks it back up (or gives up on it). */
const WAKE_TO: Stage[] = ["matched", "contacted", "replied", "closed_lost"];
/** Waking into these claims outreach happened, so it must be backed by a rep-approved message. */
const WAKE_REQUIRES_APPROVED_OUTREACH: Stage[] = ["contacted", "replied"];

export function isStage(value: unknown): value is Stage {
  return typeof value === "string" && STAGES.some(stage => stage === value);
}

/** True when the rep has approved (or sent) at least one message for this lead. */
export function hasApprovedOutreach(messages: Pick<Message, "leadId" | "status">[], leadId: string): boolean {
  return messages.some(message => message.leadId === leadId && (message.status === "approved" || message.status === "sent"));
}

/**
 * Why a stage move is not allowed, or null when it is.
 * `approvedOutreach` is only known server-side; when omitted (the board) that check is skipped
 * and the API enforces it.
 */
export function stageTransitionError(from: Stage, to: Stage, approvedOutreach?: boolean): string | null {
  if (!isStage(to)) return "Unknown stage";
  if (from === to) return null;
  if (to === "snoozed" && !SNOOZABLE_FROM.includes(from)) {
    return `A ${stageLabels[from].toLowerCase()} lead can't be snoozed. Only matched, contacted or replied leads can.`;
  }
  if (from === "snoozed") {
    if (!WAKE_TO.includes(to)) return `A snoozed lead can only move back to Matched, Contacted, Replied, or to Closed lost.`;
    if (WAKE_REQUIRES_APPROVED_OUTREACH.includes(to) && approvedOutreach === false) {
      return `This lead has no approved message yet, so it can't move to ${stageLabels[to]}. Move it to Matched and approve outreach first.`;
    }
  }
  return null;
}

export function canMoveStage(from: Stage, to: Stage, approvedOutreach?: boolean): boolean {
  return stageTransitionError(from, to, approvedOutreach) === null;
}

export function mergeLeadUpdates(current: Lead[], updates: Lead[]): Lead[] {
  const byId = new Map(updates.map(lead => [lead.id, lead]));
  return current.map(lead => byId.get(lead.id) ?? lead).sort((a, b) => b.fitScore - a.fitScore);
}

export function mergeMessages(current: Message[] | undefined, updates: Message[]): Message[] {
  const byId = new Map((current ?? []).map(message => [message.id, message]));
  for (const message of updates) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.channel.localeCompare(b.channel));
}

export const stageLabels: Record<Stage, string> = {
  matched: "Matched", contacted: "Contacted", replied: "Replied", meeting_booked: "Meeting booked", snoozed: "Snoozed", closed_won: "Closed won", closed_lost: "Closed lost",
};

export function formatSignalDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}
