/**
 * 初期化API
 *
 * DBの初期化・スタブデータ投入を行う。
 * アプリ起動時に一度呼ぶことでDBにデータが入る。
 */
import { NextResponse } from "next/server";
import { syncAll } from "@/lib/sync";
import { syncMembers } from "@/lib/sync";
import { seedSnapshots } from "@/lib/snapshot";

export async function POST() {
  try {
    syncMembers();
    const result = await syncAll();
    seedSnapshots();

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
