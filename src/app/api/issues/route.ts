/**
 * Issue一覧・更新API
 *
 * GET: フィルタ付きIssue一覧（配下Taskも含む）をDBキャッシュから取得
 * PUT: Issue情報をGitLabに書き戻し、成功ならDBキャッシュも更新
 */
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ensureProject } from "@/lib/sync";
import { updateIssue as updateGitLabIssue } from "@/lib/gitlab-client";
import { Issue, Task, Member } from "@/types";

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const projectId = ensureProject();
    const params = request.nextUrl.searchParams;

    const milestone = params.get("milestone") || undefined;
    const label = params.get("label") || undefined;
    const status = params.get("status") || undefined;
    const assignee = params.get("assignee") || undefined;
    const page = parseInt(params.get("page") || "1", 10);
    const perPage = parseInt(params.get("per_page") || "20", 10);

    // メンバー一覧取得（名前解決用）
    const members = db
      .prepare("SELECT * FROM members")
      .all() as Member[];
    const memberMap = new Map(members.map((m) => [m.gitlab_user_id, m.name]));

    // Issue一覧取得（フィルタ条件構築）
    let where = "WHERE i.project_id = ?";
    const queryParams: (string | number)[] = [projectId];

    if (milestone) {
      where += " AND i.milestone = ?";
      queryParams.push(milestone);
    }
    if (label) {
      where += " AND i.labels LIKE ?";
      queryParams.push(`%"${label}"%`);
    }
    if (status) {
      where += " AND i.status = ?";
      queryParams.push(status);
    }
    if (assignee) {
      where += " AND i.assignee_ids LIKE ?";
      queryParams.push(`%${assignee}%`);
    }

    // フィルタがTask側にも適用される場合のサブクエリ（担当者フィルタ）
    let taskAssigneeFilter = "";
    if (assignee) {
      taskAssigneeFilter = `
        OR i.id IN (
          SELECT DISTINCT t.parent_issue_id FROM tasks t
          WHERE t.project_id = ? AND t.assignee_ids LIKE ? AND t.parent_issue_id IS NOT NULL
        )
      `;
      // 既存のassigneeフィルタを調整（IssueまたはTask配下が一致）
      where = where.replace(
        `AND i.assignee_ids LIKE ?`,
        `AND (i.assignee_ids LIKE ? ${taskAssigneeFilter})`
      );
      queryParams.push(projectId, `%${assignee}%`);
    }

    // 総件数取得
    const countRow = db
      .prepare(`SELECT COUNT(*) as total FROM issues i ${where}`)
      .get(...queryParams) as { total: number };

    // ページネーション付きIssue取得
    const offset = (page - 1) * perPage;
    const issues = db
      .prepare(
        `SELECT i.* FROM issues i ${where} ORDER BY i.gitlab_iid ASC LIMIT ? OFFSET ?`
      )
      .all(...queryParams, perPage, offset) as Issue[];

    // ページ内の全IssueのTaskを一括取得（N+1解消）
    const issueIds = issues.map((i) => i.id);
    let allTasks: Task[] = [];

    if (issueIds.length > 0) {
      let taskWhere = `WHERE t.parent_issue_id IN (${issueIds.map(() => "?").join(",")})`;
      const taskParams: (string | number)[] = [...issueIds];

      if (label) {
        taskWhere += " AND t.labels LIKE ?";
        taskParams.push(`%"${label}"%`);
      }
      if (status) {
        taskWhere += " AND t.status = ?";
        taskParams.push(status);
      }

      allTasks = db
        .prepare(`SELECT t.* FROM tasks t ${taskWhere} ORDER BY t.gitlab_iid ASC`)
        .all(...taskParams) as Task[];
    }

    // IssueごとにTaskをグルーピング
    const tasksByIssueId = new Map<number, Task[]>();
    for (const task of allTasks) {
      const list = tasksByIssueId.get(task.parent_issue_id!) || [];
      list.push(task);
      tasksByIssueId.set(task.parent_issue_id!, list);
    }

    const issuesWithTasks = issues.map((issue) => {
      const tasks = tasksByIssueId.get(issue.id) || [];

      const assigneeIds: number[] = JSON.parse(issue.assignee_ids || "[]");
      const assigneeNames = assigneeIds
        .map((id) => memberMap.get(id))
        .filter((n): n is string => n != null);

      return {
        ...issue,
        tasks: tasks.map((t) => {
          const tAssigneeIds: number[] = JSON.parse(t.assignee_ids || "[]");
          return {
            ...t,
            assignee_names: tAssigneeIds
              .map((id) => memberMap.get(id))
              .filter((n): n is string => n != null),
          };
        }),
        assignee_names: assigneeNames,
      };
    });

    return NextResponse.json({
      data: issuesWithTasks,
      total: countRow.total,
      page,
      per_page: perPage,
      total_pages: Math.ceil(countRow.total / perPage),
    });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { iid, expected_updated_at, ...updateParams } = body;

    if (!iid) {
      return NextResponse.json({ error: "iid is required" }, { status: 400 });
    }

    // 競合検出: 保存前にGitLab側の最新データを取得して updated_at を比較
    if (expected_updated_at) {
      const { fetchIssue } = await import("@/lib/gitlab-client");
      const latest = await fetchIssue(iid);
      if (latest && latest.updated_at !== expected_updated_at) {
        // 競合発生: GitLab側で更新されている
        const db = getDb();
        const projectId = ensureProject();

        // DBキャッシュを最新データで更新
        db.prepare(`
          UPDATE issues SET
            title = ?, status = ?, assignee_ids = ?, due_date = ?,
            milestone = ?, labels = ?, updated_at = ?, synced_at = ?
          WHERE project_id = ? AND gitlab_iid = ?
        `).run(
          latest.title,
          latest.state,
          JSON.stringify(latest.assignees.map((a) => a.id)),
          latest.due_date,
          latest.milestone?.title ?? null,
          JSON.stringify(latest.labels),
          latest.updated_at,
          new Date().toISOString(),
          projectId,
          iid
        );

        return NextResponse.json({
          success: false,
          conflict: true,
          message: "GitLab側で更新がありました。最新データに更新しました。",
          latest: latest,
        }, { status: 409 });
      }
    }

    // GitLab APIにPUT（スタブ時はメモリ更新）
    const updated = await updateGitLabIssue(iid, updateParams);

    // DBキャッシュを更新
    const db = getDb();
    const projectId = ensureProject();

    db.prepare(`
      UPDATE issues SET
        title = ?, status = ?, assignee_ids = ?, due_date = ?,
        milestone = ?, labels = ?, updated_at = ?, synced_at = ?
      WHERE project_id = ? AND gitlab_iid = ?
    `).run(
      updated.title,
      updated.state,
      JSON.stringify(updated.assignees.map((a) => a.id)),
      updated.due_date,
      updated.milestone?.title ?? null,
      JSON.stringify(updated.labels),
      updated.updated_at,
      new Date().toISOString(),
      projectId,
      iid
    );

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
