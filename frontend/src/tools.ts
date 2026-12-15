import data from "./fixtures/tools.json";

// Like the orbit, this is not in the API contract: it is built from data/org/org.json by scripts/make-fixtures.py.
export interface Tool {
  name: string; category: string; purpose: string; how_to_request: string; self_serve?: boolean;
  needs: string[]; steps: string[]; commands: { run: string; does: string }[]; fixes: { problem: string; fix: string }[]; key: { names: string[]; where: string } | null; check: string; guide: string;
  owner: { id: string; name: string; role: string };
}
export const toolGuide = data as { space: string; start: string; commands_note: string; key_rules: string[]; tools: Tool[] };
export const toolsOwnedBy = (personId: string) => toolGuide.tools.filter((t) => t.owner.id === personId && !t.self_serve);
export const findTool = (name: string) => toolGuide.tools.find((t) => t.name === name);

const nicknames: Record<string, string> = {
  "GitHub org": "github", "Node.js": "node|nodejs|npm", "VS Code": "vscode|visual studio code", "GTM Office app": "run the app|start the app", "Team vault": "vault",
  "Neo4j Aura": "neo4j", "Nebius Token Factory": "nebius", "Hunter.io": "hunter", "Gmail test inbox": "gmail|test inbox", "CI runners": "ci|ci checks", "Expense portal": "expenses?", "Desk booking": "book a desk",
};
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const patterns = toolGuide.tools.map((t) => ({ tool: t, re: new RegExp(`(?<![\\w.])(?:${escape(t.name)}${nicknames[t.name] ? `|${nicknames[t.name]}` : ""})(?![\\w])`, "i") }));
/** The tools a question names, so the side panel can link to their full guides. */
export const toolsIn = (question: string) => patterns.filter((p) => p.re.test(question)).map((p) => p.tool);
export const asksAboutTools = (question: string) => /\b(tools?|install|set ?up|keys?)\b/i.test(question);
