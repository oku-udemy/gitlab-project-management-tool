/**
 * メンバー別稼働状況レポートAPI
 *
 * GET: 指定期間のメンバー別稼働状況を返す
 * - 稼働可能: available_hoursテーブルの合計
 * - 見積合計: due_dateが期間内のTaskのestimate_hours合計
 * - 実績合計: 同上のspent_hours合計
 */
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ensureProject, syncMembers } from "@/lib/sync";
import { Member, MemberWorkload } from "@/types";

export async function GET(request: NextRequest) {
  try {
    const projectId = ensureProject();
    syncMembers();

    const db = getDb();
    const params = request.nextUrl.searchParams;
    const startDate = params.get("start_date");
    const endDate = params.get("end_date");

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: "start_date and end_date are required" },
        { status: 400 }
      );
    }

    const members = db.prepare("SELECT * FROM members ORDER BY name").all() as Member[];

    const workloads: MemberWorkload[] = members.map((member) => {
      // 稼働可能時間の合計
      const availRow = db
        .prepare(
          `SELECT SUM(hours) as total FROM available_hours
           WHERE member_id = ? AND date >= ? AND date <= ?`
        )
        .get(member.id, startDate, endDate) as { total: number | null };

      // 見積もり/実績合計（担当者のdue_dateが期間内のTask）
      const taskRow = db
        .prepare(
          `SELECT
             SUM(estimate_hours) as est_total,
             SUM(spent_hours) as spent_total,
             COUNT(CASE WHEN estimate_hours IS NOT NULL THEN 1 END) as has_estimate
           FROM tasks
           WHERE project_id = ?
             AND assignee_ids LIKE ?
             AND due_date >= ? AND due_date <= ?`
        )
        .get(
          projectId,
          `%${member.gitlab_user_id}%`,
          startDate,
          endDate
        ) as { est_total: number | null; spent_total: number | null; has_estimate: number };

      const available = availRow.total;
      const estimate = taskRow.est_total;
      const spent = taskRow.spent_total;

      // 見積もり未入力のTaskしかない場合は "-" 相当（null）
      const hasData = taskRow.has_estimate > 0;

      return {
        member_id: member.id,
        member_name: member.name,
        available_hours: available,
        estimate_total: hasData ? estimate : null,
        spent_total: hasData ? spent : null,
        free_hours:
          available != null && estimate != null
            ? Math.round((available - estimate) * 10) / 10
            : null,
        utilization_rate:
          available != null && available > 0 && estimate != null
            ? Math.round((estimate / available) * 100)
            : null,
      };
    });

    return NextResponse.json(workloads);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
