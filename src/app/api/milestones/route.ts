/**
 * マイルストーン一覧API
 *
 * GET: GitLabから取得したマイルストーン一覧を返す（フィルタ用）
 */
import { NextResponse } from "next/server";
import { fetchMilestones } from "@/lib/gitlab-client";

export async function GET() {
  try {
    const milestones = await fetchMilestones();
    return NextResponse.json(milestones);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
