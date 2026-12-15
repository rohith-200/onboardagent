import data from "./fixtures/tools.json";

// Like the orbit, this is not in the API contract: it is built from data/org/org.json by scripts/make-fixtures.py.
export interface Tool {
  name: string; category: string; purpose: string; how_to_request: string; self_serve?: boolean;
  steps: string[]; commands: string[]; key: { names: string[]; where: string } | null; check: string; guide: string;
  owner: { id: string; name: string; role: string };
}
export const toolGuide = data as { space: string; start: string; commands_note: string; key_rules: string[]; tools: Tool[] };
export const toolsOwnedBy = (personId: string) => toolGuide.tools.filter((t) => t.owner.id === personId && !t.self_serve);
export const toolId = (name: string) => `tool-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
