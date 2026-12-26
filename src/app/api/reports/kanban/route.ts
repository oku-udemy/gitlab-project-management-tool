/**
 * カンバンボードデータAPI
 *
 * GET: ラベルベースのカンバン列にIssue/Taskを割り振って返す
 * - Open/Closedは固定列
 * - 中間ステータスはconfig.yamlのkanban.columnsで定義
 */
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getConfig } from "@/lib/config";
import { ensureProject, syncMembers } from "@/lib/sync";
import { Issue, Task, Member, KanbanColumn, KanbanCard } from "@/types";

export async function GET(request: NextRequest) {
  try {
    const projectId = ensureProject();
    syncMembers();

    const db = getDb();
    const config = getConfig();
    const params = request.nextUrl.searchParams;

    const milestone = params.get("milestone") || undefined;
    const label = params.get("label") || undefined;
    const showIssues = params.get("show_issues") !== "false";
    const showTasks = params.get("show_tasks") !== "false";

    const members = db.prepare("SELECT * FROM members").all() as Member[];
    const memberMap = new Map(members.map((m) => [m.gitlab_user_id, m.name]));

    // Issue/Task取得
    let issueWhere = "WHERE i.project_id = ?";
    const issueParams: (string | number)[] = [projectId];

    if (milestone) {
      issueWhere += " AND i.milestone = ?";
      issueParams.push(milestone);
    }
    if (label) {
      issueWhere += " AND i.labels LIKE ?";
      issueParams.push(`%"${label}"%`);
    }

    const issues = showIssues
      ? (db.prepare(`SELECT * FROM issues i ${issueWhere}`).all(...issueParams) as Issue[])
      : [];

    let taskWhere = "WHERE t.project_id = ?";
    const taskParams: (string | number)[] = [projectId];

    if (milestone) {
      // Taskにはmilestoneがないので、親Issueのmilestoneでフィルタ
      taskWhere += " AND t.parent_issue_id IN (SELECT id FROM issues WHERE milestone = ? AND project_id = ?)";
      taskParams.push(milestone, projectId);
    }
    if (label) {
      taskWhere += " AND t.labels LIKE ?";
      taskParams.push(`%"${label}"%`);
    }

    const tasks = showTasks
      ? (db.prepare(`SELECT * FROM tasks t ${taskWhere}`).all(...taskParams) as Task[])
      : [];

    // カンバン列の定義
    const kanbanColumns = config.kanban.columns;
    const columnLabels = new Set(kanbanColumns.map((c) => c.label));

    const today = new Date().toISOString().slice(0, 10);

    // カードを列に振り分ける
    function makeCard(
      item: Issue | Task,
      type: "issue" | "task"
    ): KanbanCard {
      const assigneeIds: number[] = JSON.parse(item.assignee_ids || "[]");
      return {
        gitlab_iid: item.gitlab_iid,
        title: item.title,
        assignee_names: assigneeIds
          .map((id) => memberMap.get(id))
          .filter((n): n is string => n != null),
        due_date: item.due_date,
        is_overdue: item.due_date != null && item.due_date < today && item.status !== "closed",
        type,
      };
    }

    function getColumnForItem(item: Issue | Task): string {
      if (item.status === "closed") return "__closed__";

      const itemLabels: string[] = JSON.parse(item.labels || "[]");
      for (const lbl of itemLabels) {
        if (columnLabels.has(lbl)) return lbl;
      }

      return "__open__";
    }

    // 列構築
    const columns: KanbanColumn[] = [];

    // Open列
    const openCards: KanbanCard[] = [];
    // 中間列
    const midColumns: Map<string, KanbanCard[]> = new Map();
    for (const col of kanbanColumns) {
      midColumns.set(col.label, []);
    }
    // Closed列
    const closedCards: KanbanCard[] = [];

    // Issue振り分け
    for (const issue of issues) {
      const col = getColumnForItem(issue);
      const card = makeCard(issue, "issue");
      if (col === "__open__") openCards.push(card);
      else if (col === "__closed__") closedCards.push(card);
      else midColumns.get(col)?.push(card);
    }

    // Task振り分け
    for (const task of tasks) {
      const col = getColumnForItem(task);
      const card = makeCard(task, "task");
      if (col === "__open__") openCards.push(card);
      else if (col === "__closed__") closedCards.push(card);
      else midColumns.get(col)?.push(card);
    }

    // 列を順番に並べる
    columns.push({ label: "Open", order: 0, cards: openCards });
    for (const col of kanbanColumns) {
      columns.push({
        label: col.label,
        order: col.order,
        cards: midColumns.get(col.label) || [],
      });
    }
    columns.push({ label: "Closed", order: 999, cards: closedCards });

    // 総計
    const totalIssues = issues.length;
    const closedIssues = issues.filter((i) => i.status === "closed").length;
    const totalTasks = tasks.length;
    const closedTasksCount = tasks.filter((t) => t.status === "closed").length;

    return NextResponse.json({
      columns,
      summary: {
        issues: { total: totalIssues, open: totalIssues - closedIssues, closed: closedIssues },
        tasks: { total: totalTasks, open: totalTasks - closedTasksCount, closed: closedTasksCount },
      },
    });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
