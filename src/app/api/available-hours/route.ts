/**
 * 稼働可能時間API
 *
 * GET: 指定期間のメンバー別稼働可能時間を返す
 * PUT: メンバー別の稼働可能時間を保存する
 */
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { syncMembers, ensureProject } from "@/lib/sync";
import { Member, AvailableHour } from "@/types";

export async function GET(request: NextRequest) {
  try {
    ensureProject();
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

    const hours = db
      .prepare(
        `SELECT ah.* FROM available_hours ah
         JOIN members m ON ah.member_id = m.id
         WHERE ah.date >= ? AND ah.date <= ?
         ORDER BY m.name, ah.date`
      )
      .all(startDate, endDate) as AvailableHour[];

    // メンバーごとに整理
    const memberHours = members.map((member) => ({
      member_id: member.id,
      member_name: member.name,
      hours: hours.filter((h) => h.member_id === member.id),
    }));

    return NextResponse.json(memberHours);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { member_id, hours } = body as {
      member_id: number;
      hours: { date: string; hours: number }[];
    };

    if (!member_id || !hours) {
      return NextResponse.json(
        { error: "member_id and hours are required" },
        { status: 400 }
      );
    }

    const db = getDb();

    const stmt = db.prepare(`
      INSERT INTO available_hours (member_id, date, hours)
      VALUES (?, ?, ?)
      ON CONFLICT(member_id, date) DO UPDATE SET hours = excluded.hours
    `);

    const transaction = db.transaction(() => {
      for (const h of hours) {
        stmt.run(member_id, h.date, h.hours);
      }
    });
    transaction();

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
