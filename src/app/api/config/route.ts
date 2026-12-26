/**
 * 設定情報API（フロントエンド向け）
 *
 * GET: GitLab URLやproject_idなど、UI表示に必要な設定を返す
 * トークン等の機密情報は含めない
 */
import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config";

export async function GET() {
  try {
    const config = getConfig();
    return NextResponse.json({
      gitlab_url: config.gitlab.url,
      project_id: config.gitlab.project_id,
    });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
