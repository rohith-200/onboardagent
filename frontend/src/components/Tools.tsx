import { useState } from "react";
import { ArrowLeft, Check, ChevronRight, Copy, KeyRound, MessageSquare } from "lucide-react";
import { findTool, toolGuide, type Tool } from "../tools";
import { Face } from "./Face";

interface Props { openTool: string | null; onOpen: (name: string | null) => void; onOwner: (personId: string) => void; onAsk: (question: string) => void }

function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"" | "copied" | "failed">("");
  async function copy() {
    try { await navigator.clipboard.writeText(text); setState("copied"); } catch { setState("failed"); }
    setTimeout(() => setState(""), 2000);
  }
  return (
    <button className="btn" aria-label={label} onClick={() => void copy()}>
      {state === "copied" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Select to copy" : "Copy"}</span>
    </button>
  );
}

function Guide({ tool, onOpen, onOwner, onAsk }: { tool: Tool } & Omit<Props, "openTool">) {
  return (
    <section className="tools guide" aria-labelledby="guide-title">
      <button className="btn" onClick={() => onOpen(null)}><ArrowLeft size={16} aria-hidden />All tools</button>
      <h2 id="guide-title">Set up {tool.name}</h2>
      <p>{tool.purpose}.</p>
      {tool.needs.length > 0 && <>
        <h3>Before you start</h3>
        <div className="row">{tool.needs.map((n) => (findTool(n) ? <button key={n} className="btn" onClick={() => onOpen(n)}>{n}</button> : <span key={n} className="chip">{n}</span>))}</div>
      </>}
      <h3>Get access</h3>
      <p>{tool.how_to_request}.</p>
      <h3>Step by step</h3>
      <ol className="guide-steps">{tool.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      {tool.commands.length > 0 && <>
        <h3>Terminal commands</h3>
        <p className="muted small">{toolGuide.commands_note}</p>
        <ol className="guide-commands">{tool.commands.map((c) => (
          <li key={c.run}><div><p>{c.does}</p><pre tabIndex={0}>{c.run}</pre></div><CopyButton text={c.run} label={`Copy: ${c.run}`} /></li>
        ))}</ol>
      </>}
      {tool.key && <>
        <h3>Find the key</h3>
        <p>{tool.key.where}</p>
        <p>{tool.key.names.map((n) => <code key={n}>{n}</code>)}</p>
        <p className="muted small">{toolGuide.key_rules[0]}.</p>
      </>}
      <h3>Check it works</h3>
      <p className="guide-check"><Check size={18} aria-hidden />{tool.check}</p>
      {tool.fixes.length > 0 && <><h3>If something goes wrong</h3><dl>{tool.fixes.map((f) => <div key={f.problem}><dt>{f.problem}</dt><dd>{f.fix}</dd></div>)}</dl></>}
      <h3>Who can help</h3>
      <div className="row">
        <button className="mini" onClick={() => onOwner(tool.owner.id)}><Face id={tool.owner.id} size={38} /><span><strong>{tool.owner.name}</strong><br />{tool.owner.role}</span></button>
        <button className="btn" onClick={() => onAsk(`How do I set up ${tool.name}?`)}><MessageSquare size={16} aria-hidden />Ask co-pilot</button>
      </div>
      <p className="muted small">{tool.guide} · {toolGuide.space}</p>
    </section>
  );
}

export function Tools({ openTool, ...actions }: Props) {
  const { tools, start, key_rules, space } = toolGuide;
  const tool = openTool ? findTool(openTool) : undefined;
  if (tool) return <Guide key={tool.name} tool={tool} {...actions} />;
  return (
    <section className="tools" aria-labelledby="tools-title">
      <h2 id="tools-title">My tools</h2>
      <p>{start}</p>
      <details className="key-rules">
        <summary><KeyRound size={18} aria-hidden />Where do I find keys?</summary>
        <ul className="bullets">{key_rules.map((r) => <li key={r}>{r}</li>)}</ul>
      </details>
      {[...new Set(tools.map((t) => t.category))].map((g) => (
        <div key={g}>
          <h3>{g}</h3>
          <div className="tool-list">
            {tools.filter((t) => t.category === g).map((t) => (
              <button key={t.name} className="tool" onClick={() => actions.onOpen(t.name)}>
                <span><strong>{t.name}</strong><span className="muted small">{t.purpose}</span></span>
                {t.key && <span className="pill amber">Key needed</span>}<ChevronRight size={18} aria-hidden />
              </button>
            ))}
          </div>
        </div>
      ))}
      <p className="muted small">Guides come from the {space}.</p>
    </section>
  );
}
