/**
 * 同期処理モジュール
 *
 * GitLab APIから取得したデータをSQLiteキャッシュに反映する。
 * GitLabが常にSource of Truthであり、DBはキャッシュ+拡張情報の保存場所。
 *
 * 同期方式:
 *   差分同期（デフォルト）: 前回synced_at以降に更新されたIssue/Taskだけ取得
 *   全量同期: Issue/Task全件を取得してキャッシュ更新（削除検知も行う）
 */
import { getDb } from "./db";
import { getConfig } from "./config";
import {
  fetchIssues,
  fetchTasks,
  fetchIssue,
  fetchTask,
  fetchParentMap,
  parsePmMeta,
} from "./gitlab-client";
import { GitLabIssue } from "@/types";

/** プロジェクトをDB上に確保する（なければ作成） */
export function ensureProject(): number {
  const db = getDb();
  const config = getConfig();

  const existing = db
    .prepare("SELECT id FROM projects WHERE gitlab_project_id = ?")
    .get(config.gitlab.project_id) as { id: number } | undefined;

  if (existing) return existing.id;

  const result = db
    .prepare(
      "INSERT INTO projects (gitlab_project_id, name) VALUES (?, ?)"
    )
    .run(config.gitlab.project_id, `Project #${config.gitlab.project_id}`);

  return result.lastInsertRowid as number;
}

/**
 * メンバーをDBに登録する（config.yamlから）
 * default_hours_per_day, is_active はUI管理のため上書きしない
 */
export function syncMembers(): void {
  const db = getDb();
  const config = getConfig();

  const stmt = db.prepare(`
    INSERT INTO members (gitlab_user_id, name, username)
    VALUES (?, ?, ?)
    ON CONFLICT(gitlab_user_id) DO UPDATE SET name = excluded.name, username = excluded.username
  `);

  for (const m of config.members) {
    stmt.run(m.gitlab_user_id, m.name, m.username);
  }
}

/** Issue 1件をキャッシュに反映する */
function upsertIssue(projectId: number, issue: GitLabIssue): void {
  const db = getDb();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO issues (gitlab_iid, project_id, title, status, assignee_ids, due_date, milestone, labels, updated_at, synced_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(project_id, gitlab_iid) DO UPDATE SET
      title = excluded.title,
      status = excluded.status,
      assignee_ids = excluded.assignee_ids,
      due_date = excluded.due_date,
      milestone = excluded.milestone,
      labels = excluded.labels,
      updated_at = excluded.updated_at,
      synced_at = excluded.synced_at
  `).run(
    issue.iid,
    projectId,
    issue.title,
    issue.state,
    JSON.stringify(issue.assignees.map((a) => a.id)),
    issue.due_date,
    issue.milestone?.title ?? null,
    JSON.stringify(issue.labels),
    issue.updated_at,
    now
  );
}

/** Task 1件をキャッシュに反映する */
function upsertTask(
  projectId: number,
  task: GitLabIssue,
  parentIssueDbId: number | null
): void {
  const db = getDb();
  const now = new Date().toISOString();
  const meta = parsePmMeta(task.description);

  db.prepare(`
    INSERT INTO tasks (gitlab_iid, project_id, parent_issue_id, title, status, assignee_ids, start_date, due_date, labels, estimate_hours, spent_hours, updated_at, synced_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(project_id, gitlab_iid) DO UPDATE SET
      parent_issue_id = excluded.parent_issue_id,
      title = excluded.title,
      status = excluded.status,
      assignee_ids = excluded.assignee_ids,
      start_date = excluded.start_date,
      due_date = excluded.due_date,
      labels = excluded.labels,
      estimate_hours = excluded.estimate_hours,
      spent_hours = excluded.spent_hours,
      updated_at = excluded.updated_at,
      synced_at = excluded.synced_at
  `).run(
    task.iid,
    projectId,
    parentIssueDbId,
    task.title,
    task.state,
    JSON.stringify(task.assignees.map((a) => a.id)),
    task.start_date ?? null,
    task.due_date,
    JSON.stringify(task.labels),
    meta.estimate_hours,
    meta.spent_hours,
    task.updated_at,
    now
  );
}

/** 前回同期日時を取得する */
function getLastSyncedAt(projectId: number): string | null {
  const db = getDb();
  const row = db
    .prepare("SELECT synced_at FROM projects WHERE id = ?")
    .get(projectId) as { synced_at: string | null } | undefined;
  return row?.synced_at ?? null;
}

/** DB上の全Issue iidを取得する（削除検知用） */
function getAllIssueIids(projectId: number): Set<number> {
  const db = getDb();
  const rows = db
    .prepare("SELECT gitlab_iid FROM issues WHERE project_id = ?")
    .all(projectId) as { gitlab_iid: number }[];
  return new Set(rows.map((r) => r.gitlab_iid));
}

/** DB上の全Task iidを取得する（削除検知用） */
function getAllTaskIids(projectId: number): Set<number> {
  const db = getDb();
  const rows = db
    .prepare("SELECT gitlab_iid FROM tasks WHERE project_id = ?")
    .all(projectId) as { gitlab_iid: number }[];
  return new Set(rows.map((r) => r.gitlab_iid));
}

/** DB上の既存Issue iid → DB id マップを構築する */
function buildIssueIidToDbIdMap(projectId: number): Record<number, number> {
  const db = getDb();
  const rows = db
    .prepare("SELECT id, gitlab_iid FROM issues WHERE project_id = ?")
    .all(projectId) as { id: number; gitlab_iid: number }[];
  const map: Record<number, number> = {};
  for (const r of rows) map[r.gitlab_iid] = r.id;
  return map;
}

export interface SyncResult {
  issues: number;
  tasks: number;
  mode: "full" | "diff";
  deletedIssues?: number;
  deletedTasks?: number;
}

/**
 * 同期実行
 *
 * full=false (デフォルト): 差分同期
 *   - DB上の前回synced_at以降に更新されたIssue/Taskだけ取得
 *   - 初回（synced_atなし）は自動的に全量同期にフォールバック
 *   - API呼び出し: fetchIssues(updatedAfter) + fetchTasks(updatedAfter) + fetchParentMap()
 *
 * full=true: 全量同期
 *   - Issue/Task全件を取得してキャッシュ更新
 *   - GitLab側で削除されたIssue/TaskをDBからも削除（削除検知）
 *   - API呼び出し: fetchIssues() + fetchTasks() + fetchParentMap()
 */
export async function syncAll(full = false): Promise<SyncResult> {
  const projectId = ensureProject();
  syncMembers();

  const lastSyncedAt = getLastSyncedAt(projectId);

  // 初回同期（synced_atなし）は全量同期にフォールバック
  const isFullSync = full || !lastSyncedAt;

  const [issues, tasks, parentMap] = await Promise.all([
    fetchIssues(isFullSync ? undefined : { updatedAfter: lastSyncedAt }),
    fetchTasks(isFullSync ? undefined : { updatedAfter: lastSyncedAt }),
    fetchParentMap(),
  ]);

  const db = getDb();

  // 差分同期: 既存マップを使う / 全量同期: 新しく構築
  let issueIidToDbId: Record<number, number> = isFullSync
    ? {}
    : buildIssueIidToDbIdMap(projectId);

  // Issueをupsert
  const issueTransaction = db.transaction(() => {
    for (const issue of issues) {
      upsertIssue(projectId, issue);
      const row = db
        .prepare("SELECT id FROM issues WHERE project_id = ? AND gitlab_iid = ?")
        .get(projectId, issue.iid) as { id: number };
      issueIidToDbId[issue.iid] = row.id;
    }
  });
  issueTransaction();

  // 全量同期時: 差分でmapが不完全なので再構築
  if (!isFullSync) {
    issueIidToDbId = buildIssueIidToDbIdMap(projectId);
  }

  // Taskをupsert（親IssueのDB idを紐づけ）
  const taskTransaction = db.transaction(() => {
    for (const task of tasks) {
      const parentIssueIid = parentMap[task.iid];
      const parentIssueDbId = parentIssueIid
        ? issueIidToDbId[parentIssueIid] ?? null
        : null;
      upsertTask(projectId, task, parentIssueDbId);
    }
  });
  taskTransaction();

  // 全量同期時の削除検知: GitLab側にないものをDBから削除
  let deletedIssues = 0;
  let deletedTasks = 0;

  if (isFullSync) {
    const gitlabIssueIids = new Set(issues.map((i) => i.iid));
    const gitlabTaskIids = new Set(tasks.map((t) => t.iid));
    const dbIssueIids = getAllIssueIids(projectId);
    const dbTaskIids = getAllTaskIids(projectId);

    const deleteTransaction = db.transaction(() => {
      for (const iid of dbIssueIids) {
        if (!gitlabIssueIids.has(iid)) {
          db.prepare("DELETE FROM issues WHERE project_id = ? AND gitlab_iid = ?").run(projectId, iid);
          deletedIssues++;
        }
      }
      for (const iid of dbTaskIids) {
        if (!gitlabTaskIids.has(iid)) {
          db.prepare("DELETE FROM tasks WHERE project_id = ? AND gitlab_iid = ?").run(projectId, iid);
          deletedTasks++;
        }
      }
    });
    deleteTransaction();
  }

  // プロジェクトの同期日時を更新
  db.prepare("UPDATE projects SET synced_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    projectId
  );

  return {
    issues: issues.length,
    tasks: tasks.length,
    mode: isFullSync ? "full" : "diff",
    ...(isFullSync ? { deletedIssues, deletedTasks } : {}),
  };
}

/**
 * 個別Issue同期: 1件のIssue + 配下Taskを同期
 *
 * 配下Taskの特定にはDBキャッシュの親子関係を使い、
 * 個別にfetchTask()で取得する。Task全件取得は行わない。
 */
export async function syncIssue(issueIid: number): Promise<boolean> {
  const projectId = ensureProject();

  const issue = await fetchIssue(issueIid);
  if (!issue) return false;

  upsertIssue(projectId, issue);

  const db = getDb();
  const issueRow = db
    .prepare("SELECT id FROM issues WHERE project_id = ? AND gitlab_iid = ?")
    .get(projectId, issueIid) as { id: number } | undefined;

  if (issueRow) {
    // DBキャッシュから配下TaskのIIDを取得（API呼び出し不要）
    const childTasks = db
      .prepare("SELECT gitlab_iid FROM tasks WHERE parent_issue_id = ?")
      .all(issueRow.id) as { gitlab_iid: number }[];

    // 配下Taskを個別に同期
    for (const { gitlab_iid } of childTasks) {
      const task = await fetchTask(gitlab_iid);
      if (task) {
        upsertTask(projectId, task, issueRow.id);
      }
    }
  }

  return true;
}

/**
 * 個別Task同期: 1件のTaskを同期
 *
 * 親IssueのDB idはDBキャッシュから取得し、parentMap全件取得は行わない。
 */
export async function syncTask(taskIid: number): Promise<boolean> {
  const projectId = ensureProject();

  const task = await fetchTask(taskIid);
  if (!task) return false;

  // DBキャッシュから既存の親Issue関係を引く（API呼び出し不要）
  const db = getDb();
  const existing = db
    .prepare("SELECT parent_issue_id FROM tasks WHERE project_id = ? AND gitlab_iid = ?")
    .get(projectId, taskIid) as { parent_issue_id: number | null } | undefined;

  upsertTask(projectId, task, existing?.parent_issue_id ?? null);
  return true;
}
