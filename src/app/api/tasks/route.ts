/**
 * Task API
 *
 * POST: 新規Task作成（親Issueのラベルを継承）
 * PUT: Task情報をGitLabに書き戻し、成功ならDBキャッシュも更新
 * 見積もり/実績時間はdescription埋め込み方式で管理する
 */
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ensureProject } from "@/lib/sync";
import {
  updateIssue as updateGitLabIssue,
  createTask as createGitLabTask,
  parsePmMeta,
  updatePmMeta,
  fetchTask,
} from "@/lib/gitlab-client";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { title, parent_issue_iid, assignee_ids, start_date, due_date, estimate_hours } = body;

    if (!title || !parent_issue_iid) {
      return NextResponse.json(
        { error: "title and parent_issue_iid are required" },
        { status: 400 }
      );
    }

    // pm-meta付きdescriptionを生成
    let description = `${title}の作業内容。`;
    if (estimate_hours != null && estimate_hours > 0) {
      description += `\n\n<!-- pm-meta: {"estimate_hours": ${estimate_hours}, "spent_hours": null} -->`;
    }

    const created = await createGitLabTask({
      title,
      parent_issue_iid,
      assignee_ids: assignee_ids ?? [],
      description,
      start_date: start_date || null,
      due_date: due_date || null,
    });

    const meta = parsePmMeta(created.description);

    // DBキャッシュにINSERT
    const db = getDb();
    const projectId = ensureProject();

    // 親IssueのDB idを取得
    const parentRow = db.prepare(
      "SELECT id FROM issues WHERE project_id = ? AND gitlab_iid = ?"
    ).get(projectId, parent_issue_iid) as { id: number } | undefined;

    db.prepare(`
      INSERT INTO tasks (
        gitlab_iid, project_id, parent_issue_id, title, status,
        assignee_ids, start_date, due_date, labels,
        estimate_hours, spent_hours, updated_at, synced_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      created.iid,
      projectId,
      parentRow?.id ?? null,
      created.title,
      created.state,
      JSON.stringify(created.assignees.map((a) => a.id)),
      created.start_date ?? null,
      created.due_date,
      JSON.stringify(created.labels),
      meta.estimate_hours,
      meta.spent_hours,
      created.updated_at,
      new Date().toISOString()
    );

    return NextResponse.json({ success: true, data: { ...created, ...meta } });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      iid,
      expected_updated_at,
      estimate_hours,
      spent_hours,
      ...updateParams
    } = body;

    if (!iid) {
      return NextResponse.json({ error: "iid is required" }, { status: 400 });
    }

    // 競合検出 + 見積/実績変更の両方でTaskデータが必要なので、1回だけ取得する
    let cachedTask: Awaited<ReturnType<typeof fetchTask>> | undefined;

    async function getTask() {
      if (cachedTask === undefined) cachedTask = await fetchTask(iid);
      return cachedTask;
    }

    // 競合検出: 保存前にGitLab側の最新データを取得して updated_at を比較
    if (expected_updated_at) {
      const latest = await getTask();
      if (latest && latest.updated_at !== expected_updated_at) {
        const db = getDb();
        const projectId = ensureProject();
        const meta = parsePmMeta(latest.description);

        db.prepare(`
          UPDATE tasks SET
            title = ?, status = ?, assignee_ids = ?,
            start_date = ?, due_date = ?, labels = ?,
            estimate_hours = ?, spent_hours = ?,
            updated_at = ?, synced_at = ?
          WHERE project_id = ? AND gitlab_iid = ?
        `).run(
          latest.title,
          latest.state,
          JSON.stringify(latest.assignees.map((a) => a.id)),
          latest.start_date ?? null,
          latest.due_date,
          JSON.stringify(latest.labels),
          meta.estimate_hours,
          meta.spent_hours,
          latest.updated_at,
          new Date().toISOString(),
          projectId,
          iid
        );

        return NextResponse.json({
          success: false,
          conflict: true,
          message: "GitLab側で更新がありました。最新データに更新しました。",
          latest: { ...latest, ...meta },
        }, { status: 409 });
      }
    }

    // 見積もり/実績時間が変更される場合、descriptionを更新
    if (estimate_hours !== undefined || spent_hours !== undefined) {
      const existing = await getTask();
      if (!existing) {
        return NextResponse.json({ error: `Task #${iid} not found` }, { status: 404 });
      }

      const currentMeta = parsePmMeta(existing.description);
      const newMeta = {
        estimate_hours: estimate_hours !== undefined ? estimate_hours : currentMeta.estimate_hours,
        spent_hours: spent_hours !== undefined ? spent_hours : currentMeta.spent_hours,
      };

      updateParams.description = updatePmMeta(existing.description, newMeta);
    }

    // GitLab APIにPUT
    const updated = await updateGitLabIssue(iid, updateParams);
    const meta = parsePmMeta(updated.description);

    // DBキャッシュを更新
    const db = getDb();
    const projectId = ensureProject();

    db.prepare(`
      UPDATE tasks SET
        title = ?, status = ?, assignee_ids = ?,
        start_date = ?, due_date = ?, labels = ?,
        estimate_hours = ?, spent_hours = ?,
        updated_at = ?, synced_at = ?
      WHERE project_id = ? AND gitlab_iid = ?
    `).run(
      updated.title,
      updated.state,
      JSON.stringify(updated.assignees.map((a) => a.id)),
      updated.start_date ?? null,
      updated.due_date,
      JSON.stringify(updated.labels),
      meta.estimate_hours,
      meta.spent_hours,
      updated.updated_at,
      new Date().toISOString(),
      projectId,
      iid
    );

    return NextResponse.json({ success: true, data: { ...updated, ...meta } });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
