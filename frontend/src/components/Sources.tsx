import { Building2, FileCode, FileText, GitCommitHorizontal, GitPullRequest, History, type LucideIcon } from "lucide-react";
import type { Source, SourceType } from "../contract";

const icons: Record<SourceType, LucideIcon> = {
  file: FileCode, doc: FileText, pr: GitPullRequest, commit: GitCommitHorizontal, checkpoint: History, org: Building2,
};

export function Sources({ items, label = "Sources" }: { items: Source[]; label?: string }) {
  if (!items.length) return null;
  return (
    <ul className="chips" aria-label={label}>
      {items.map((s, i) => {
        const Icon = icons[s.type] ?? FileText;
        const system = s.type === "org" ? "Company directory" : s.type === "checkpoint" ? "Entire" : s.type === "doc" && !s.url?.includes("github.com") ? "Project docs" : "GitHub";
        const inner = <><Icon size={14} aria-hidden /><span>{system} · {s.label}</span></>;
        return (
          <li key={`${s.ref}-${i}`}>
            {s.url && /^https?:\/\//.test(s.url)
              ? <a className="chip" href={s.url} target="_blank" rel="noreferrer">{inner}</a>
              : <span className="chip">{inner}</span>}
          </li>
        );
      })}
    </ul>
  );
}
