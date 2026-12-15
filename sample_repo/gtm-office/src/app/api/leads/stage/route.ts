// 11. POST /api/leads/stage — REAL (Neo4j)
import type { StageRequest, Lead } from "@/contract/types";
import { handle, readBody, requireFields, ApiError, now } from "@/lib/http";
import { useFixtures as fixturesEnabled } from "@/lib/env";
import { loadLeads, loadMessages, saveLeadState } from "@/lib/repo";
import { hasApprovedOutreach, isStage, stageTransitionError } from "@/lib/lead-state";
import { logEvent } from "@/lib/neo4j";
import { store, stubEvent } from "@/lib/stub-store";

export async function POST(req: Request) {
  return handle<{ lead: Lead }>(async () => {
    const body = await readBody<StageRequest>(req);
    requireFields(body, ["leadId", "stage"]);
    if (!isStage(body.stage)) throw new ApiError("BAD_REQUEST", "Unknown stage");

    const lead = fixturesEnabled()
      ? store().leads.find((l) => l.id === body.leadId)
      : (await loadLeads([body.leadId]))[0];
    if (!lead) throw new ApiError("NOT_FOUND", "Lead not found");

    // Approval history only matters when waking a snoozed lead, so only load it then.
    const approvedOutreach = lead.stage === "snoozed"
      ? hasApprovedOutreach(fixturesEnabled() ? store().messages : await loadMessages({ leadId: lead.id }), lead.id)
      : undefined;
    const invalid = stageTransitionError(lead.stage, body.stage, approvedOutreach);
    if (invalid) throw new ApiError("BAD_REQUEST", invalid);

    const from = lead.stage;
    lead.stage = body.stage;
    lead.lastActor = "rep";
    lead.updatedAt = now();
    if (fixturesEnabled()) {
      stubEvent("rep", "stage_changed", `${from} -> ${body.stage}`, lead.id);
    } else {
      await saveLeadState(lead);
      await logEvent("rep", "stage_changed", `${lead.company.name}: ${from} -> ${body.stage}`, lead.id);
    }
    return { lead };
  });
}
