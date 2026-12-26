/**
 * メンバー一覧API
 *
 * GET: DBに登録されたメンバー一覧を返す
 */
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { syncMembers, ensureProject } from "@/lib/sync";
import { Member } from "@/types";

export async function GET() {
  try {
    ensureProject();
    syncMembers();

    const db = getDb();
    const members = db.prepare("SELECT * FROM members ORDER BY name").all() as Member[];

    return NextResponse.json(members);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
