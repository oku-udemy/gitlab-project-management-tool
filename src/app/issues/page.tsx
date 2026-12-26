/**
 * Issue / Task 一覧ページ
 *
 * 設計書7.1に基づくメイン画面。
 * - Issue一覧のアコーディオンでTask展開
 * - フィルタ（MS・ラベル・ステータス・担当者）
 * - インライン編集・保存
 * - 個別同期・一括同期
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import Pagination from "@/components/Pagination";
import ErrorDialog from "@/components/ErrorDialog";
import { Issue, Task, Member } from "@/types";

/** 日付表示のフォーマット（M/D形式） */
function formatDate(dateStr: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/** 日時表示のフォーマット（M/D H:mm形式） */
function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Issue行の編集状態型
// ---------------------------------------------------------------------------
interface IssueEditState {
  title: string;
  status: string;
  assignee_ids: number[];
  due_date: string;
  milestone: string;
  labels: string[];
  updated_at: string;
}

interface TaskEditState {
  title: string;
  status: string;
  assignee_ids: number[];
  start_date: string;
  due_date: string;
  estimate_hours: string;
  spent_hours: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// メインコンポーネント
// ---------------------------------------------------------------------------
export default function IssuesPage() {
  // 一覧データ
  const [issues, setIssues] = useState<(Issue & { tasks: (Task & { assignee_names: string[] })[]; assignee_names: string[] })[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);

  // ページネーション
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // フィルタ
  const [milestones, setMilestones] = useState<{ title: string }[]>([]);
  const [labels, setLabels] = useState<{ name: string }[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [filterMs, setFilterMs] = useState("");
  const [filterLabel, setFilterLabel] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterAssignee, setFilterAssignee] = useState("");

  // アコーディオン展開状態
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  // 編集状態
  const [editingIssue, setEditingIssue] = useState<number | null>(null);
  const [issueEditData, setIssueEditData] = useState<IssueEditState | null>(null);
  const [editingTask, setEditingTask] = useState<number | null>(null);
  const [taskEditData, setTaskEditData] = useState<TaskEditState | null>(null);
  const [saving, setSaving] = useState(false);

  // GitLab URL（IIDリンク用）
  const [gitlabBaseUrl, setGitlabBaseUrl] = useState<string>("");

  // 競合検出ダイアログ
  const [conflict, setConflict] = useState<{
    type: "issue" | "task";
    iid: number;
    message: string;
  } | null>(null);

  // 新規タスク作成状態
  const [creatingTaskFor, setCreatingTaskFor] = useState<number | null>(null);
  const [newTaskData, setNewTaskData] = useState<TaskEditState>({
    title: "", status: "opened", assignee_ids: [],
    start_date: "", due_date: "", estimate_hours: "", spent_hours: "",
    updated_at: "",
  });

  // 初期化（DB + スタブデータ投入）
  useEffect(() => {
    async function init() {
      try {
        await fetch("/api/init", { method: "POST" });
        setInitialized(true);
      } catch {
        setError("初期化に失敗しました");
      }
    }
    init();
  }, []);

  // フィルタ選択肢の取得
  useEffect(() => {
    if (!initialized) return;
    Promise.all([
      fetch("/api/milestones").then((r) => r.json()),
      fetch("/api/labels").then((r) => r.json()),
      fetch("/api/members").then((r) => r.json()),
      fetch("/api/config").then((r) => r.json()),
    ]).then(([ms, lbl, mem, cfg]) => {
      setMilestones(ms);
      setLabels(lbl);
      setMembers(mem);
      if (cfg.gitlab_url && cfg.project_id) {
        setGitlabBaseUrl(`${cfg.gitlab_url}/-/issues`);
      }
    });
  }, [initialized]);

  // データ取得
  const fetchData = useCallback(async () => {
    if (!initialized) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterMs) params.set("milestone", filterMs);
      if (filterLabel) params.set("label", filterLabel);
      if (filterStatus) params.set("status", filterStatus);
      if (filterAssignee) params.set("assignee", filterAssignee);
      params.set("page", String(page));
      params.set("per_page", "20");

      const res = await fetch(`/api/issues?${params}`);
      const json = await res.json();
      setIssues(json.data);
      setTotalPages(json.total_pages);
    } catch {
      setError("データの取得に失敗しました");
    } finally {
      setLoading(false);
    }
  }, [initialized, filterMs, filterLabel, filterStatus, filterAssignee, page]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // 一括同期（full=trueで全量、falseで差分）
  async function handleSyncAll(full = false) {
    setSyncing(true);
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "all", full }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      await fetchData();
    } catch (e) {
      setError(String(e));
    } finally {
      setSyncing(false);
    }
  }

  // 個別Issue同期
  async function handleSyncIssue(iid: number) {
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "issue", iid }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      await fetchData();
    } catch (e) {
      setError(String(e));
    }
  }

  // Issue編集開始
  function startEditIssue(issue: Issue & { assignee_names: string[] }) {
    setEditingIssue(issue.gitlab_iid);
    setIssueEditData({
      title: issue.title,
      status: issue.status,
      assignee_ids: JSON.parse(issue.assignee_ids || "[]"),
      due_date: issue.due_date || "",
      milestone: issue.milestone || "",
      labels: JSON.parse(issue.labels || "[]"),
      updated_at: issue.updated_at || "",
    });
  }

  // Issue保存（force=trueで競合時も強制上書き）
  async function handleSaveIssue(iid: number, force = false) {
    if (!issueEditData) return;
    setSaving(true);
    try {
      const res = await fetch("/api/issues", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          iid,
          expected_updated_at: force ? undefined : issueEditData.updated_at || undefined,
          title: issueEditData.title,
          state_event: issueEditData.status === "closed" ? "close" : "reopen",
          assignee_ids: issueEditData.assignee_ids,
          due_date: issueEditData.due_date || null,
          milestone: issueEditData.milestone || null,
          labels: issueEditData.labels.join(","),
        }),
      });
      const json = await res.json();

      if (res.status === 409 && json.conflict) {
        setConflict({ type: "issue", iid, message: json.message });
        await fetchData();
        setSaving(false);
        return;
      }

      if (!json.success) throw new Error(json.error);
      setEditingIssue(null);
      setIssueEditData(null);
      await fetchData();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  }

  // Task編集開始
  function startEditTask(task: Task) {
    setEditingTask(task.gitlab_iid);
    setTaskEditData({
      title: task.title,
      status: task.status,
      assignee_ids: JSON.parse(task.assignee_ids || "[]"),
      start_date: task.start_date || "",
      due_date: task.due_date || "",
      estimate_hours: task.estimate_hours != null ? String(task.estimate_hours) : "",
      spent_hours: task.spent_hours != null ? String(task.spent_hours) : "",
      updated_at: task.updated_at || "",
    });
  }

  // Task保存（force=trueで競合時も強制上書き）
  async function handleSaveTask(iid: number, force = false) {
    if (!taskEditData) return;
    setSaving(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          iid,
          expected_updated_at: force ? undefined : taskEditData.updated_at || undefined,
          title: taskEditData.title,
          state_event: taskEditData.status === "closed" ? "close" : "reopen",
          assignee_ids: taskEditData.assignee_ids,
          start_date: taskEditData.start_date || null,
          due_date: taskEditData.due_date || null,
          estimate_hours: taskEditData.estimate_hours ? parseFloat(taskEditData.estimate_hours) : null,
          spent_hours: taskEditData.spent_hours ? parseFloat(taskEditData.spent_hours) : null,
        }),
      });
      const json = await res.json();

      if (res.status === 409 && json.conflict) {
        setConflict({ type: "task", iid, message: json.message });
        await fetchData();
        setSaving(false);
        return;
      }

      if (!json.success) throw new Error(json.error);
      setEditingTask(null);
      setTaskEditData(null);
      await fetchData();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  }

  // 新規タスク作成
  function startCreateTask(issueIid: number) {
    setCreatingTaskFor(issueIid);
    setNewTaskData({
      title: "", status: "opened", assignee_ids: [],
      start_date: "", due_date: "", estimate_hours: "", spent_hours: "",
      updated_at: "",
    });
  }

  async function handleCreateTask(parentIssueIid: number) {
    if (!newTaskData.title.trim()) {
      setError("タイトルを入力してください");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTaskData.title,
          parent_issue_iid: parentIssueIid,
          assignee_ids: newTaskData.assignee_ids,
          start_date: newTaskData.start_date || null,
          due_date: newTaskData.due_date || null,
          estimate_hours: newTaskData.estimate_hours ? parseFloat(newTaskData.estimate_hours) : null,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      setCreatingTaskFor(null);
      await fetchData();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  }

  // アコーディオン切り替え
  function toggleExpand(issueId: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(issueId)) next.delete(issueId);
      else next.add(issueId);
      return next;
    });
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Issue / Task 一覧</h2>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            className="btn btn-primary"
            onClick={() => handleSyncAll(false)}
            disabled={syncing}
            title="前回同期以降の変更分だけを取得（API負荷: 小）"
          >
            {syncing ? <><span className="spinner" /> 同期中...</> : "差分同期"}
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => handleSyncAll(true)}
            disabled={syncing}
            title="全件を取得して削除検知も実行（API負荷: 大）"
          >
            全量同期
          </button>
        </div>
      </div>

      {/* フィルタバー */}
      <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <label style={{ fontSize: 13 }}>
          MS:
          <select className="select" style={{ marginLeft: 4 }} value={filterMs} onChange={(e) => { setFilterMs(e.target.value); setPage(1); }}>
            <option value="">全て</option>
            {milestones.map((m) => <option key={m.title} value={m.title}>{m.title}</option>)}
          </select>
        </label>
        <label style={{ fontSize: 13 }}>
          ラベル:
          <select className="select" style={{ marginLeft: 4 }} value={filterLabel} onChange={(e) => { setFilterLabel(e.target.value); setPage(1); }}>
            <option value="">全て</option>
            {labels.map((l) => <option key={l.name} value={l.name}>{l.name}</option>)}
          </select>
        </label>
        <label style={{ fontSize: 13 }}>
          ステータス:
          <select className="select" style={{ marginLeft: 4 }} value={filterStatus} onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}>
            <option value="">全て</option>
            <option value="opened">Open</option>
            <option value="closed">Closed</option>
          </select>
        </label>
        <label style={{ fontSize: 13 }}>
          担当者:
          <select className="select" style={{ marginLeft: 4 }} value={filterAssignee} onChange={(e) => { setFilterAssignee(e.target.value); setPage(1); }}>
            <option value="">全て</option>
            {members.map((m) => <option key={m.gitlab_user_id} value={String(m.gitlab_user_id)}>{m.name}</option>)}
          </select>
        </label>
      </div>

      {/* テーブル */}
      {loading ? (
        <div style={{ padding: 40, textAlign: "center" }}>
          <span className="spinner" style={{ width: 24, height: 24 }} />
          <p style={{ marginTop: 8, color: "#64748b", fontSize: 14 }}>読み込み中...</p>
        </div>
      ) : issues.length === 0 ? (
        <p style={{ color: "#64748b", fontSize: 14, textAlign: "center", padding: 40 }}>
          該当するIssueがありません
        </p>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th style={{ width: 60 }}>IID</th>
                <th>タイトル</th>
                <th style={{ width: 80 }}>状態</th>
                <th style={{ width: 100 }}>担当者</th>
                <th style={{ width: 90 }}>期限</th>
                <th style={{ width: 80 }}>MS</th>
                <th style={{ width: 100 }}>ラベル</th>
                <th style={{ width: 90 }}>更新日時</th>
                <th style={{ width: 80 }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {issues.map((issue) => {
                const isExpanded = expanded.has(issue.id);
                const isEditing = editingIssue === issue.gitlab_iid;

                return (
                  <IssueRow
                    key={issue.id}
                    issue={issue}
                    isExpanded={isExpanded}
                    isEditing={isEditing}
                    editData={isEditing ? issueEditData : null}
                    members={members}
                    milestones={milestones}
                    labels={labels}
                    saving={saving}
                    editingTask={editingTask}
                    taskEditData={taskEditData}
                    onToggle={() => toggleExpand(issue.id)}
                    onSync={() => handleSyncIssue(issue.gitlab_iid)}
                    onStartEdit={() => startEditIssue(issue)}
                    onCancelEdit={() => { setEditingIssue(null); setIssueEditData(null); }}
                    onSave={() => handleSaveIssue(issue.gitlab_iid)}
                    onEditChange={(data) => setIssueEditData(data)}
                    onStartEditTask={startEditTask}
                    onCancelEditTask={() => { setEditingTask(null); setTaskEditData(null); }}
                    onSaveTask={(iid) => handleSaveTask(iid)}
                    onTaskEditChange={(data) => setTaskEditData(data)}
                    creatingTask={creatingTaskFor === issue.gitlab_iid}
                    newTaskData={creatingTaskFor === issue.gitlab_iid ? newTaskData : null}
                    onStartCreateTask={() => startCreateTask(issue.gitlab_iid)}
                    onCancelCreateTask={() => setCreatingTaskFor(null)}
                    onSaveCreateTask={() => handleCreateTask(issue.gitlab_iid)}
                    onNewTaskChange={(data) => setNewTaskData(data)}
                    gitlabBaseUrl={gitlabBaseUrl}
                  />
                );
              })}
            </tbody>
          </table>

          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}

      {error && <ErrorDialog message={error} onClose={() => setError(null)} />}

      {/* 競合検出ダイアログ */}
      {conflict && (
        <div className="dialog-overlay" onClick={() => setConflict(null)}>
          <div className="dialog-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <h3 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 600, color: "#d97706" }}>
              競合検出
            </h3>
            <p style={{ margin: "0 0 20px", fontSize: 14, lineHeight: 1.6 }}>
              {conflict.message}
            </p>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button
                className="btn btn-secondary"
                onClick={() => {
                  setConflict(null);
                  if (conflict.type === "issue") {
                    setEditingIssue(null);
                    setIssueEditData(null);
                  } else {
                    setEditingTask(null);
                    setTaskEditData(null);
                  }
                }}
              >
                最新データで置き換え
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  const c = conflict;
                  setConflict(null);
                  if (c.type === "issue") {
                    handleSaveIssue(c.iid, true);
                  } else {
                    handleSaveTask(c.iid, true);
                  }
                }}
              >
                自分の変更で上書き
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => setConflict(null)}
              >
                キャンセル
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Issue行コンポーネント
// ---------------------------------------------------------------------------
interface IssueRowProps {
  issue: Issue & { tasks: (Task & { assignee_names: string[] })[]; assignee_names: string[] };
  isExpanded: boolean;
  isEditing: boolean;
  editData: IssueEditState | null;
  members: Member[];
  milestones: { title: string }[];
  labels: { name: string }[];
  saving: boolean;
  editingTask: number | null;
  taskEditData: TaskEditState | null;
  onToggle: () => void;
  onSync: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSave: () => void;
  onEditChange: (data: IssueEditState) => void;
  onStartEditTask: (task: Task) => void;
  onCancelEditTask: () => void;
  onSaveTask: (iid: number) => void;
  onTaskEditChange: (data: TaskEditState) => void;
  creatingTask: boolean;
  newTaskData: TaskEditState | null;
  onStartCreateTask: () => void;
  onCancelCreateTask: () => void;
  onSaveCreateTask: () => void;
  onNewTaskChange: (data: TaskEditState) => void;
  gitlabBaseUrl: string;
}

function IssueRow({
  issue,
  isExpanded,
  isEditing,
  editData,
  members,
  milestones,
  labels: labelOptions,
  saving,
  editingTask,
  taskEditData,
  onToggle,
  onSync,
  onStartEdit,
  onCancelEdit,
  onSave,
  onEditChange,
  onStartEditTask,
  onCancelEditTask,
  onSaveTask,
  onTaskEditChange,
  creatingTask,
  newTaskData,
  onStartCreateTask,
  onCancelCreateTask,
  onSaveCreateTask,
  onNewTaskChange,
  gitlabBaseUrl,
}: IssueRowProps) {
  return (
    <>
      {/* Issue行 */}
      <tr style={{ background: isEditing ? "#fefce8" : undefined }}>
        <td style={{ fontWeight: 600 }}>
          {gitlabBaseUrl ? (
            <a href={`${gitlabBaseUrl}/${issue.gitlab_iid}`} target="_blank" rel="noopener noreferrer"
              style={{ color: "#6366f1", textDecoration: "none" }}
              onMouseOver={(e) => (e.currentTarget.style.textDecoration = "underline")}
              onMouseOut={(e) => (e.currentTarget.style.textDecoration = "none")}
            >#{issue.gitlab_iid}</a>
          ) : (
            <span style={{ color: "#6366f1" }}>#{issue.gitlab_iid}</span>
          )}
        </td>
        <td>
          {isEditing && editData ? (
            <input
              className="input"
              style={{ width: "100%" }}
              value={editData.title}
              onChange={(e) => onEditChange({ ...editData, title: e.target.value })}
            />
          ) : (
            <span
              style={{ cursor: "pointer" }}
              onClick={onToggle}
            >
              <span style={{ marginRight: 6 }}>{isExpanded ? "▼" : "▶"}</span>
              {issue.title}
            </span>
          )}
        </td>
        <td>
          {isEditing && editData ? (
            <select
              className="select"
              style={{ fontSize: 12 }}
              value={editData.status}
              onChange={(e) => onEditChange({ ...editData, status: e.target.value })}
            >
              <option value="opened">open</option>
              <option value="closed">closed</option>
            </select>
          ) : (
            <span className={`badge ${issue.status === "opened" ? "badge-open" : "badge-closed"}`}>
              {issue.status === "opened" ? "open" : "closed"}
            </span>
          )}
        </td>
        <td>
          {isEditing && editData ? (
            <select
              className="select"
              style={{ fontSize: 12 }}
              value={editData.assignee_ids[0] ?? ""}
              onChange={(e) => onEditChange({
                ...editData,
                assignee_ids: e.target.value ? [Number(e.target.value)] : [],
              })}
            >
              <option value="">-</option>
              {members.map((m) => <option key={m.gitlab_user_id} value={m.gitlab_user_id}>{m.name}</option>)}
            </select>
          ) : (
            <span style={{ fontSize: 13 }}>{issue.assignee_names.join(", ") || "-"}</span>
          )}
        </td>
        <td>
          {isEditing && editData ? (
            <input
              className="input"
              type="date"
              style={{ fontSize: 12 }}
              value={editData.due_date}
              onChange={(e) => onEditChange({ ...editData, due_date: e.target.value })}
            />
          ) : (
            formatDate(issue.due_date)
          )}
        </td>
        <td>
          {isEditing && editData ? (
            <select
              className="select"
              style={{ fontSize: 12 }}
              value={editData.milestone}
              onChange={(e) => onEditChange({ ...editData, milestone: e.target.value })}
            >
              <option value="">-</option>
              {milestones.map((m) => <option key={m.title} value={m.title}>{m.title}</option>)}
            </select>
          ) : (
            <span style={{ fontSize: 13 }}>{issue.milestone || "-"}</span>
          )}
        </td>
        <td>
          <span style={{ fontSize: 12 }}>
            {JSON.parse(issue.labels || "[]").join(", ") || "-"}
          </span>
        </td>
        <td style={{ fontSize: 12, color: "#64748b" }}>{formatDateTime(issue.updated_at)}</td>
        <td>
          <div style={{ display: "flex", gap: 2 }}>
            {isEditing ? (
              <>
                <button className="btn-icon" title="保存" onClick={onSave} disabled={saving}>
                  {saving ? <span className="spinner" /> : "💾"}
                </button>
                <button className="btn-icon" title="キャンセル" onClick={onCancelEdit}>✖</button>
              </>
            ) : (
              <>
                <button className="btn-icon" title="編集" onClick={onStartEdit}>✏️</button>
                <button className="btn-icon" title="同期" onClick={onSync}>🔄</button>
              </>
            )}
          </div>
        </td>
      </tr>

      {/* Task一覧（展開時） */}
      {isExpanded && (
        <tr>
          <td colSpan={9} style={{ padding: "0 0 0 32px", background: "#f8fafc" }}>
            <table className="nested-table" style={{ margin: "8px 0" }}>
              <thead>
                <tr>
                  <th style={{ width: 55 }}>IID</th>
                  <th>タイトル</th>
                  <th style={{ width: 75 }}>状態</th>
                  <th style={{ width: 90 }}>担当</th>
                  <th style={{ width: 85 }}>開始</th>
                  <th style={{ width: 85 }}>終了</th>
                  <th style={{ width: 55 }}>見積</th>
                  <th style={{ width: 55 }}>実績</th>
                  <th style={{ width: 85 }}>更新</th>
                  <th style={{ width: 70 }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {issue.tasks.map((task) => {
                  const isTaskEditing = editingTask === task.gitlab_iid;
                  return (
                    <TaskRow
                      key={task.id}
                      task={task}
                      isEditing={isTaskEditing}
                      editData={isTaskEditing ? taskEditData : null}
                      members={members}
                      saving={saving}
                      onStartEdit={() => onStartEditTask(task)}
                      onCancelEdit={onCancelEditTask}
                      onSave={() => onSaveTask(task.gitlab_iid)}
                      onEditChange={onTaskEditChange}
                      gitlabBaseUrl={gitlabBaseUrl}
                    />
                  );
                })}
                {/* 新規タスク作成行 */}
                {creatingTask && newTaskData && (
                  <tr style={{ background: "#ecfdf5" }}>
                    <td style={{ fontSize: 12, color: "#10b981", fontWeight: 600 }}>NEW</td>
                    <td>
                      <input
                        className="input"
                        style={{ width: "100%", fontSize: 12 }}
                        value={newTaskData.title}
                        onChange={(e) => onNewTaskChange({ ...newTaskData, title: e.target.value })}
                        placeholder="タスク名を入力"
                        autoFocus
                      />
                    </td>
                    <td><span className="badge badge-open">open</span></td>
                    <td>
                      <select
                        className="select"
                        style={{ fontSize: 11, padding: "2px 4px" }}
                        value={newTaskData.assignee_ids[0] ?? ""}
                        onChange={(e) => onNewTaskChange({
                          ...newTaskData,
                          assignee_ids: e.target.value ? [Number(e.target.value)] : [],
                        })}
                      >
                        <option value="">-</option>
                        {members.map((m) => <option key={m.gitlab_user_id} value={m.gitlab_user_id}>{m.name}</option>)}
                      </select>
                    </td>
                    <td>
                      <input
                        className="input"
                        type="date"
                        style={{ fontSize: 11, padding: "2px 4px" }}
                        value={newTaskData.start_date}
                        onChange={(e) => onNewTaskChange({ ...newTaskData, start_date: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className="input"
                        type="date"
                        style={{ fontSize: 11, padding: "2px 4px" }}
                        value={newTaskData.due_date}
                        onChange={(e) => onNewTaskChange({ ...newTaskData, due_date: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className="input"
                        type="number"
                        step="0.5"
                        style={{ width: 50, fontSize: 11, padding: "2px 4px" }}
                        value={newTaskData.estimate_hours}
                        onChange={(e) => onNewTaskChange({ ...newTaskData, estimate_hours: e.target.value })}
                        placeholder="-"
                      />
                    </td>
                    <td>-</td>
                    <td style={{ fontSize: 11, color: "#64748b" }}>-</td>
                    <td>
                      <div style={{ display: "flex", gap: 2 }}>
                        <button className="btn-icon" title="作成" onClick={onSaveCreateTask} disabled={saving}>
                          {saving ? <span className="spinner" /> : "💾"}
                        </button>
                        <button className="btn-icon" title="キャンセル" onClick={onCancelCreateTask}>✖</button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {/* タスク追加ボタン */}
            {!creatingTask && (
              <button
                className="btn"
                style={{ fontSize: 12, padding: "4px 12px", marginBottom: 8 }}
                onClick={onStartCreateTask}
              >
                ＋ タスク追加
              </button>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Task行コンポーネント
// ---------------------------------------------------------------------------
interface TaskRowProps {
  task: Task & { assignee_names: string[] };
  isEditing: boolean;
  editData: TaskEditState | null;
  members: Member[];
  saving: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSave: () => void;
  onEditChange: (data: TaskEditState) => void;
  gitlabBaseUrl: string;
}

function TaskRow({
  task,
  isEditing,
  editData,
  members,
  saving,
  onStartEdit,
  onCancelEdit,
  onSave,
  onEditChange,
  gitlabBaseUrl,
}: TaskRowProps) {
  return (
    <tr style={{ background: isEditing ? "#fefce8" : undefined }}>
      <td style={{ fontWeight: 600, fontSize: 12 }}>
        {gitlabBaseUrl ? (
          <a href={`${gitlabBaseUrl}/${task.gitlab_iid}`} target="_blank" rel="noopener noreferrer"
            style={{ color: "#8b5cf6", textDecoration: "none" }}
            onMouseOver={(e) => (e.currentTarget.style.textDecoration = "underline")}
            onMouseOut={(e) => (e.currentTarget.style.textDecoration = "none")}
          >#{task.gitlab_iid}</a>
        ) : (
          <span style={{ color: "#8b5cf6" }}>#{task.gitlab_iid}</span>
        )}
      </td>
      <td>
        {isEditing && editData ? (
          <input
            className="input"
            style={{ width: "100%", fontSize: 12 }}
            value={editData.title}
            onChange={(e) => onEditChange({ ...editData, title: e.target.value })}
          />
        ) : (
          task.title
        )}
      </td>
      <td>
        {isEditing && editData ? (
          <select
            className="select"
            style={{ fontSize: 11, padding: "2px 4px" }}
            value={editData.status}
            onChange={(e) => onEditChange({ ...editData, status: e.target.value })}
          >
            <option value="opened">open</option>
            <option value="closed">closed</option>
          </select>
        ) : (
          <span className={`badge ${task.status === "opened" ? "badge-open" : "badge-closed"}`}>
            {task.status === "opened" ? "open" : "closed"}
          </span>
        )}
      </td>
      <td>
        {isEditing && editData ? (
          <select
            className="select"
            style={{ fontSize: 11, padding: "2px 4px" }}
            value={editData.assignee_ids[0] ?? ""}
            onChange={(e) => onEditChange({
              ...editData,
              assignee_ids: e.target.value ? [Number(e.target.value)] : [],
            })}
          >
            <option value="">-</option>
            {members.map((m) => <option key={m.gitlab_user_id} value={m.gitlab_user_id}>{m.name}</option>)}
          </select>
        ) : (
          <span style={{ fontSize: 12 }}>{task.assignee_names.join(", ") || "-"}</span>
        )}
      </td>
      <td>
        {isEditing && editData ? (
          <input
            className="input"
            type="date"
            style={{ fontSize: 11, padding: "2px 4px" }}
            value={editData.start_date}
            onChange={(e) => onEditChange({ ...editData, start_date: e.target.value })}
          />
        ) : (
          <span style={{ fontSize: 12 }}>{formatDate(task.start_date)}</span>
        )}
      </td>
      <td>
        {isEditing && editData ? (
          <input
            className="input"
            type="date"
            style={{ fontSize: 11, padding: "2px 4px" }}
            value={editData.due_date}
            onChange={(e) => onEditChange({ ...editData, due_date: e.target.value })}
          />
        ) : (
          <span style={{ fontSize: 12 }}>{formatDate(task.due_date)}</span>
        )}
      </td>
      <td>
        {isEditing && editData ? (
          <input
            className="input"
            type="number"
            step="0.5"
            style={{ width: 50, fontSize: 11, padding: "2px 4px" }}
            value={editData.estimate_hours}
            onChange={(e) => onEditChange({ ...editData, estimate_hours: e.target.value })}
            placeholder="-"
          />
        ) : (
          <span style={{ fontSize: 12 }}>
            {task.estimate_hours != null ? `${task.estimate_hours}h` : "-"}
          </span>
        )}
      </td>
      <td>
        {isEditing && editData ? (
          <input
            className="input"
            type="number"
            step="0.5"
            style={{ width: 50, fontSize: 11, padding: "2px 4px" }}
            value={editData.spent_hours}
            onChange={(e) => onEditChange({ ...editData, spent_hours: e.target.value })}
            placeholder="-"
          />
        ) : (
          <span style={{ fontSize: 12 }}>
            {task.spent_hours != null ? `${task.spent_hours}h` : "-"}
          </span>
        )}
      </td>
      <td style={{ fontSize: 11, color: "#64748b" }}>{formatDateTime(task.updated_at)}</td>
      <td>
        <div style={{ display: "flex", gap: 2 }}>
          {isEditing ? (
            <>
              <button className="btn-icon" title="保存" onClick={onSave} disabled={saving}>
                {saving ? <span className="spinner" /> : "💾"}
              </button>
              <button className="btn-icon" title="キャンセル" onClick={onCancelEdit}>✖</button>
            </>
          ) : (
            <button className="btn-icon" title="編集" onClick={onStartEdit}>✏️</button>
          )}
        </div>
      </td>
    </tr>
  );
}
