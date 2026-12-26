/**
 * メンバー管理API
 *
 * GET: メンバー一覧（有効メンバー優先、ID順）
 * POST: メンバー新規追加
 * PUT: メンバー情報更新（名前、標準稼働時間、有効/無効）
 * DELETE: メンバー削除
 */
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { syncMembers, ensureProject } from "@/lib/sync";
import { Member } from "@/types";

export async function GET() {
  try {
    ensureProject();
    syncMembers();

    const db = getDb();
    const members = db
      .prepare("SELECT * FROM members ORDER BY is_active DESC, gitlab_user_id ASC")
      .all() as Member[];

    return NextResponse.json(members);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { gitlab_user_id, name, username, default_hours_per_day } = body;

    if (!gitlab_user_id || !name || !username) {
      return NextResponse.json(
        { error: "gitlab_user_id, name, username は必須です" },
        { status: 400 }
      );
    }

    const db = getDb();

    const existing = db
      .prepare("SELECT id FROM members WHERE gitlab_user_id = ?")
      .get(gitlab_user_id);
    if (existing) {
      return NextResponse.json(
        { error: `GitLab User ID ${gitlab_user_id} は既に登録されています` },
        { status: 409 }
      );
    }

    const result = db.prepare(`
      INSERT INTO members (gitlab_user_id, name, username, default_hours_per_day, is_active)
      VALUES (?, ?, ?, ?, 1)
    `).run(gitlab_user_id, name, username, default_hours_per_day ?? null);

    const created = db
      .prepare("SELECT * FROM members WHERE id = ?")
      .get(result.lastInsertRowid) as Member;

    return NextResponse.json({ success: true, data: created });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, name, username, default_hours_per_day, is_active } = body;

    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    const db = getDb();
    const existing = db.prepare("SELECT * FROM members WHERE id = ?").get(id) as Member | undefined;
    if (!existing) {
      return NextResponse.json({ error: "メンバーが見つかりません" }, { status: 404 });
    }

    db.prepare(`
      UPDATE members SET
        name = ?,
        username = ?,
        default_hours_per_day = ?,
        is_active = ?
      WHERE id = ?
    `).run(
      name ?? existing.name,
      username ?? existing.username,
      default_hours_per_day !== undefined ? default_hours_per_day : existing.default_hours_per_day,
      is_active !== undefined ? is_active : existing.is_active,
      id
    );

    const updated = db.prepare("SELECT * FROM members WHERE id = ?").get(id) as Member;
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    const db = getDb();
    const existing = db.prepare("SELECT * FROM members WHERE id = ?").get(id) as Member | undefined;
    if (!existing) {
      return NextResponse.json({ error: "メンバーが見つかりません" }, { status: 404 });
    }

    db.prepare("DELETE FROM available_hours WHERE member_id = ?").run(id);
    db.prepare("DELETE FROM members WHERE id = ?").run(id);

    return NextResponse.json({ success: true, message: `${existing.name} を削除しました` });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
