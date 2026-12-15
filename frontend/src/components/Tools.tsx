import { useEffect, useState } from "react";
import { Check, Copy, KeyRound, MessageSquare } from "lucide-react";
import { toolGuide, toolId } from "../tools";
import { Face } from "./Face";

interface Props { openTool: string | null; onOwner: (personId: string) => void; onAsk: (question: string) => void }

function Commands({ lines }: { lines: string[] }) {
  const [state, setState] = useState<"" | "copied" | "failed">("");
  async function copy() {
    try { await navigator.clipboard.writeText(lines.join("\n")); setState("copied"); } catch { setState("failed"); }
    setTimeout(() => setState(""), 2000);
  }
  return (
    <div className="commands">
      <pre tabIndex={0}>{lines.join("\n")}</pre>
      <button className="btn" onClick={() => void copy()}>{state === "copied" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}<span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Select the text to copy it" : "Copy commands"}</span></button>
    </div>
  );
}

export function Tools({ openTool, onOwner, onAsk }: Props) {
  const { tools, start, key_rules, space, commands_note } = toolGuide;
  const groups = [...new Set(tools.map((t) => t.category))];
  useEffect(() => {
    if (!openTool) return;
    const card = document.getElementById(toolId(openTool)) as HTMLDetailsElement | null;
    if (card) { card.open = true; card.scrollIntoView({ block: "center" }); }
  }, [openTool]);
  return (
    <section className="tools" aria-labelledby="tools-title">
      <h2 id="tools-title">My tools</h2>
      <p>{start}</p>
      <details className="key-rules">
        <summary><KeyRound size={18} aria-hidden />Where do I find keys?</summary>
        <ul className="bullets">{key_rules.map((r) => <li key={r}>{r}</li>)}</ul>
      </details>
      {groups.map((g) => (
        <div key={g}>
          <h3>{g}</h3>
          <div className="tool-list">
            {tools.filter((t) => t.category === g).map((t) => (
              <details key={t.name} id={toolId(t.name)} className="tool">
                <summary><span><strong>{t.name}</strong><span className="muted small">{t.purpose}</span></span>{t.key && <span className="pill amber">Key needed</span>}</summary>
                <h4>Get access</h4>
                <p>{t.how_to_request}.</p>
                <h4>Set it up</h4>
                <ol>{t.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                {t.commands.length > 0 && <><h4>Terminal commands</h4><Commands lines={t.commands} /></>}
                {t.key && <><h4>Find the key</h4><p>{t.key.where}</p><p>{t.key.names.map((n) => <code key={n}>{n}</code>)}</p></>}
                <h4>Check it works</h4>
                <p>{t.check}.</p>
                <div className="row">
                  <button className="mini" onClick={() => onOwner(t.owner.id)}><Face id={t.owner.id} size={34} /><span><strong>{t.owner.name}</strong><br />{t.owner.role}</span></button>
                  <button className="btn" onClick={() => onAsk(`How do I set up ${t.name}?`)}><MessageSquare size={16} aria-hidden />Ask co-pilot</button>
                </div>
                <p className="muted small">{t.guide}</p>
              </details>
            ))}
          </div>
        </div>
      ))}
      <p className="muted small">{commands_note}</p>
      <p className="muted small">Guides come from the {space}.</p>
    </section>
  );
}
