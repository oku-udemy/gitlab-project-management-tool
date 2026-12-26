/**
 * Task更新API
 *
 * PUT: Task情報をGitLabに書き戻し、成功ならDBキャッシュも更新
 * 見積もり/実績時間はdescription埋め込み方式で管理する
 */
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ensureProject } from "@/lib/sync";
import {
  updateIssue as updateGitLabIssue,
  parsePmMeta,
  updatePmMeta,
  fetchTask,
} from "@/lib/gitlab-client";

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      iid,
      estimate_hours,
      spent_hours,
      ...updateParams
    } = body;

    if (!iid) {
      return NextResponse.json({ error: "iid is required" }, { status: 400 });
    }

    // 見積もり/実績時間が変更される場合、descriptionを更新
    if (estimate_hours !== undefined || spent_hours !== undefined) {
      const existing = await fetchTask(iid);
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
