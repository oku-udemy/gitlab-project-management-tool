/**
 * 初期化API
 *
 * DBの初期化・スタブデータ投入を行う。
 * 初期化済みの場合はスキップして即座に返す（ページ遷移のたびに呼ばれるため）。
 */
import { NextResponse } from "next/server";
import { syncAll, syncMembers, ensureProject } from "@/lib/sync";
import { seedSnapshots, seedAvailableHours } from "@/lib/snapshot";
import { getDb } from "@/lib/db";

let initialized = false;

export async function POST() {
  try {
    // 初期化済みならスキップ（DBにデータがあるかで判定）
    if (!initialized) {
      const db = getDb();
      const row = db.prepare("SELECT COUNT(*) as cnt FROM projects").get() as { cnt: number };
      if (row.cnt > 0) {
        initialized = true;
        return NextResponse.json({ success: true, message: "初期化済み（スキップ）" });
      }
    } else {
      return NextResponse.json({ success: true, message: "初期化済み（スキップ）" });
    }

    syncMembers();
    const result = await syncAll();
    seedSnapshots();
    seedAvailableHours();

    initialized = true;

    return NextResponse.json({
      success: true,
      message: "初期化完了",
      synced: result,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}
