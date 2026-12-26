/**
 * 同期処理モジュール
 *
 * GitLab APIから取得したデータをSQLiteキャッシュに反映する。
 * GitLabが常にSource of Truthであり、DBはキャッシュ+拡張情報の保存場所。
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

/** メンバーをDBに登録する（config.yamlから） */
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

/** 全件同期: Issue + Task全件をGitLabから取得してキャッシュ更新 */
export async function syncAll(): Promise<{
  issues: number;
  tasks: number;
}> {
  const projectId = ensureProject();
  syncMembers();

  const [issues, tasks, parentMap] = await Promise.all([
    fetchIssues(),
    fetchTasks(),
    fetchParentMap(),
  ]);

  const db = getDb();

  // Issue iid → DB id のマップ構築用
  const issueIidToDbId: Record<number, number> = {};

  // Issueを一括upsert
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

  // Taskを一括upsert（親IssueのDB idを紐づけ）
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

  // プロジェクトの同期日時を更新
  db.prepare("UPDATE projects SET synced_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    projectId
  );

  return { issues: issues.length, tasks: tasks.length };
}

/** 個別Issue同期: 1件のIssue + 配下Taskを同期 */
export async function syncIssue(issueIid: number): Promise<boolean> {
  const projectId = ensureProject();

  const issue = await fetchIssue(issueIid);
  if (!issue) return false;

  upsertIssue(projectId, issue);

  // 配下Taskを同期
  const allTasks = await fetchTasks();
  const parentMap = await fetchParentMap();

  const row = getDb()
    .prepare("SELECT id FROM issues WHERE project_id = ? AND gitlab_iid = ?")
    .get(projectId, issueIid) as { id: number } | undefined;

  if (row) {
    for (const task of allTasks) {
      if (parentMap[task.iid] === issueIid) {
        upsertTask(projectId, task, row.id);
      }
    }
  }

  return true;
}

/** 個別Task同期: 1件のTaskを同期 */
export async function syncTask(taskIid: number): Promise<boolean> {
  const projectId = ensureProject();

  const task = await fetchTask(taskIid);
  if (!task) return false;

  const parentMap = await fetchParentMap();
  const parentIssueIid = parentMap[taskIid];

  let parentIssueDbId: number | null = null;
  if (parentIssueIid) {
    const row = getDb()
      .prepare("SELECT id FROM issues WHERE project_id = ? AND gitlab_iid = ?")
      .get(projectId, parentIssueIid) as { id: number } | undefined;
    parentIssueDbId = row?.id ?? null;
  }

  upsertTask(projectId, task, parentIssueDbId);
  return true;
}
