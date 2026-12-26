/**
 * ラベル一覧API
 *
 * GET: GitLabから取得したラベル一覧を返す（フィルタ・カンバン用）
 */
import { NextResponse } from "next/server";
import { fetchLabels } from "@/lib/gitlab-client";

export async function GET() {
  try {
    const labels = await fetchLabels();
    return NextResponse.json(labels);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
