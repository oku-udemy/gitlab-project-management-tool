/**
 * メンバー別Task一覧API（ドリルダウン用）
 *
 * GET: 指定メンバー・期間のTask一覧を返す（W2: ドリルダウン機能）
 */
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ensureProject } from "@/lib/sync";
import { Task } from "@/types";

export async function GET(request: NextRequest) {
  try {
    const projectId = ensureProject();
    const db = getDb();
    const params = request.nextUrl.searchParams;

    const memberId = params.get("member_id");
    const startDate = params.get("start_date");
    const endDate = params.get("end_date");

    if (!memberId || !startDate || !endDate) {
      return NextResponse.json(
        { error: "member_id, start_date, end_date are required" },
        { status: 400 }
      );
    }

    // メンバーのgitlab_user_idを取得
    const member = db
      .prepare("SELECT gitlab_user_id FROM members WHERE id = ?")
      .get(Number(memberId)) as { gitlab_user_id: number } | undefined;

    if (!member) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    // 該当メンバーにアサインされ、due_dateが期間内のTask一覧
    const tasks = db
      .prepare(
        `SELECT t.*, i.gitlab_iid as parent_issue_iid, i.title as parent_issue_title
         FROM tasks t
         LEFT JOIN issues i ON t.parent_issue_id = i.id
         WHERE t.project_id = ?
           AND t.assignee_ids LIKE ?
           AND t.due_date >= ? AND t.due_date <= ?
         ORDER BY t.due_date ASC, t.gitlab_iid ASC`
      )
      .all(
        projectId,
        `%${member.gitlab_user_id}%`,
        startDate,
        endDate
      ) as (Task & { parent_issue_iid: number | null; parent_issue_title: string | null })[];

    return NextResponse.json(tasks);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
