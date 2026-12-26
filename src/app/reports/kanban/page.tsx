/**
 * レポート2: ラベル別消化状況 + カンバンボード
 *
 * 設計書8.3に基づく。
 * - 総計ビュー（Issue/Task件数）
 * - カンバンボード（ラベルベースの列構成）
 * - 閲覧専用（D&Dなし）
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import ErrorDialog from "@/components/ErrorDialog";
import { KanbanColumn, KanbanCard } from "@/types";

interface KanbanData {
  columns: KanbanColumn[];
  summary: {
    issues: { total: number; open: number; closed: number };
    tasks: { total: number; open: number; closed: number };
  };
}

export default function KanbanPage() {
  const [data, setData] = useState<KanbanData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gitlabBaseUrl, setGitlabBaseUrl] = useState<string>("");

  // フィルタ
  const [milestones, setMilestones] = useState<{ title: string }[]>([]);
  const [labels, setLabels] = useState<{ name: string }[]>([]);
  const [filterMs, setFilterMs] = useState("");
  const [filterLabel, setFilterLabel] = useState("");
  const [showIssues, setShowIssues] = useState(true);
  const [showTasks, setShowTasks] = useState(true);

  // 初期化・フィルタ選択肢取得
  useEffect(() => {
    Promise.all([
      fetch("/api/init", { method: "POST" }),
      fetch("/api/milestones").then((r) => r.json()),
      fetch("/api/labels").then((r) => r.json()),
      fetch("/api/config").then((r) => r.json()),
    ]).then(([, ms, lbl, cfg]) => {
      setMilestones(ms);
      setLabels(lbl);
      if (cfg.gitlab_url && cfg.project_id) {
        setGitlabBaseUrl(`${cfg.gitlab_url}/-/issues`);
      }
    });
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterMs) params.set("milestone", filterMs);
      if (filterLabel) params.set("label", filterLabel);
      params.set("show_issues", String(showIssues));
      params.set("show_tasks", String(showTasks));

      const res = await fetch(`/api/reports/kanban?${params}`);
      const json = await res.json();
      setData(json);
    } catch {
      setError("データの取得に失敗しました");
    } finally {
      setLoading(false);
    }
  }, [filterMs, filterLabel, showIssues, showTasks]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>カンバンボード</h2>

      {/* フィルタ */}
      <div style={{ display: "flex", gap: 12, marginBottom: 16, alignItems: "center", flexWrap: "wrap" }}>
        <label style={{ fontSize: 13 }}>
          マイルストーン:
          <select className="select" style={{ marginLeft: 4 }} value={filterMs} onChange={(e) => setFilterMs(e.target.value)}>
            <option value="">全て</option>
            {milestones.map((m) => <option key={m.title} value={m.title}>{m.title}</option>)}
          </select>
        </label>
        <label style={{ fontSize: 13 }}>
          ラベル:
          <select className="select" style={{ marginLeft: 4 }} value={filterLabel} onChange={(e) => setFilterLabel(e.target.value)}>
            <option value="">全て</option>
            {labels.map((l) => <option key={l.name} value={l.name}>{l.name}</option>)}
          </select>
        </label>
        <div style={{ display: "flex", gap: 8, fontSize: 13 }}>
          <span>表示対象:</span>
          <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <input type="checkbox" checked={showIssues} onChange={(e) => setShowIssues(e.target.checked)} />
            Issue
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <input type="checkbox" checked={showTasks} onChange={(e) => setShowTasks(e.target.checked)} />
            Task
          </label>
        </div>
      </div>

      {/* 総計 */}
      {data && (
        <div style={{ display: "flex", gap: 24, marginBottom: 20, padding: "12px 16px", background: "#f1f5f9", borderRadius: 8 }}>
          <div style={{ fontSize: 14 }}>
            <span style={{ fontWeight: 600 }}>Issue: </span>
            {data.summary.issues.total}件
            <span style={{ color: "#64748b", marginLeft: 8 }}>
              (Open: {data.summary.issues.open} / Closed: {data.summary.issues.closed})
            </span>
          </div>
          <div style={{ fontSize: 14 }}>
            <span style={{ fontWeight: 600 }}>Task: </span>
            {data.summary.tasks.total}件
            <span style={{ color: "#64748b", marginLeft: 8 }}>
              (Open: {data.summary.tasks.open} / Closed: {data.summary.tasks.closed})
            </span>
          </div>
        </div>
      )}

      {/* カンバンボード */}
      {loading ? (
        <div style={{ padding: 40, textAlign: "center" }}>
          <span className="spinner" style={{ width: 24, height: 24 }} />
        </div>
      ) : data ? (
        <div style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 16 }}>
          {data.columns.map((col) => (
            <KanbanColumnView key={col.label} column={col} gitlabBaseUrl={gitlabBaseUrl} />
          ))}
        </div>
      ) : null}

      {error && <ErrorDialog message={error} onClose={() => setError(null)} />}
    </div>
  );
}

/** カンバン列コンポーネント */
function KanbanColumnView({ column, gitlabBaseUrl }: { column: KanbanColumn; gitlabBaseUrl: string }) {
  const columnColors: Record<string, string> = {
    Open: "#f1f5f9",
    "To Do": "#fef3c7",
    "In Progress": "#dbeafe",
    "In Review": "#f3e8ff",
    Closed: "#dcfce7",
  };

  return (
    <div
      style={{
        minWidth: 240,
        maxWidth: 280,
        background: columnColors[column.label] || "#f8fafc",
        borderRadius: 8,
        padding: 12,
        flexShrink: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
          paddingBottom: 8,
          borderBottom: "2px solid rgba(0,0,0,0.1)",
        }}
      >
        <span style={{ fontWeight: 600, fontSize: 14 }}>{column.label}</span>
        <span
          style={{
            background: "rgba(0,0,0,0.1)",
            borderRadius: 10,
            padding: "2px 8px",
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          {column.cards.length}
        </span>
      </div>

      {column.cards.length === 0 ? (
        <p style={{ color: "#94a3b8", fontSize: 12, textAlign: "center", padding: "16px 0" }}>
          該当なし
        </p>
      ) : (
        column.cards.map((card) => <KanbanCardView key={`${card.type}-${card.gitlab_iid}`} card={card} gitlabBaseUrl={gitlabBaseUrl} />)
      )}
    </div>
  );
}

/** カンバンカードコンポーネント */
function KanbanCardView({ card, gitlabBaseUrl }: { card: KanbanCard; gitlabBaseUrl: string }) {
  return (
    <div className="kanban-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 6 }}>
        {gitlabBaseUrl ? (
          <a
            href={`${gitlabBaseUrl}/${card.gitlab_iid}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontSize: 11, fontWeight: 600, color: card.type === "issue" ? "#6366f1" : "#8b5cf6", textDecoration: "none" }}
            onMouseOver={(e) => (e.currentTarget.style.textDecoration = "underline")}
            onMouseOut={(e) => (e.currentTarget.style.textDecoration = "none")}
          >
            #{card.gitlab_iid}
          </a>
        ) : (
          <span style={{ fontSize: 11, fontWeight: 600, color: card.type === "issue" ? "#6366f1" : "#8b5cf6" }}>
            #{card.gitlab_iid}
          </span>
        )}
        <span
          style={{
            fontSize: 10,
            padding: "1px 6px",
            borderRadius: 4,
            background: card.type === "issue" ? "#e0e7ff" : "#f3e8ff",
            color: card.type === "issue" ? "#4338ca" : "#7c3aed",
          }}
        >
          {card.type === "issue" ? "Issue" : "Task"}
        </span>
      </div>
      <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 8, lineHeight: 1.4 }}>
        {card.title}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#64748b" }}>
        <span>
          {card.assignee_names.length > 0 ? card.assignee_names.join(", ") : "-"}
        </span>
        {card.due_date && (
          <span className={card.is_overdue ? "text-overdue" : ""}>
            {new Date(card.due_date).getMonth() + 1}/{new Date(card.due_date).getDate()}
          </span>
        )}
      </div>
    </div>
  );
}
