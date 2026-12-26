/**
 * 同期API
 *
 * POST: GitLabから最新データを取得してDBキャッシュを更新
 * body.type: "all" | "issue" | "task"
 * body.iid: 個別同期時のiid
 */
import { NextRequest, NextResponse } from "next/server";
import { syncAll, syncIssue, syncTask } from "@/lib/sync";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { type, iid } = body;

    if (type === "all") {
      const result = await syncAll();
      return NextResponse.json({
        success: true,
        message: `同期完了: Issue ${result.issues}件, Task ${result.tasks}件`,
      });
    }

    if (type === "issue" && iid) {
      const success = await syncIssue(iid);
      if (!success) {
        return NextResponse.json(
          { success: false, error: `Issue #${iid} が見つかりません` },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        message: `Issue #${iid} と配下Taskを同期しました`,
      });
    }

    if (type === "task" && iid) {
      const success = await syncTask(iid);
      if (!success) {
        return NextResponse.json(
          { success: false, error: `Task #${iid} が見つかりません` },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        message: `Task #${iid} を同期しました`,
      });
    }

    return NextResponse.json(
      { error: 'type must be "all", "issue", or "task"' },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
