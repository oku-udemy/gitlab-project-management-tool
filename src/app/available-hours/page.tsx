/**
 * 稼働可能時間入力画面
 *
 * 設計書7.3に基づく。
 * メンバー×日のマトリクス形式で稼働可能時間を入力する。
 * 週単位で表示し、前週/次週ボタンで切替。
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import ErrorDialog from "@/components/ErrorDialog";
import { Member } from "@/types";

/** 月曜始まりで週の日付配列を返す */
function getWeekDates(baseDate: Date): Date[] {
  const d = new Date(baseDate);
  const day = d.getDay();
  // 月曜始まりに調整
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);

  const dates: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(d);
    dt.setDate(dt.getDate() + i);
    dates.push(dt);
  }
  return dates;
}

/** 月の全日付を返す */
function getMonthDates(year: number, month: number): Date[] {
  const dates: Date[] = [];
  const d = new Date(year, month - 1, 1);
  while (d.getMonth() === month - 1) {
    dates.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return dates;
}

function formatDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const DAY_NAMES = ["日", "月", "火", "水", "木", "金", "土"];

export default function AvailableHoursPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<number | null>(null);

  // 表示制御
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);

  // 稼働可能時間データ: { [member_id]: { [date]: hours } }
  const [hoursData, setHoursData] = useState<Record<number, Record<string, number>>>({});

  const weekDates = getWeekDates(currentDate);
  const monthDates = getMonthDates(selectedYear, selectedMonth);

  // 表示する日付（現在の週 AND 選択中の月に属する日のみ）
  const displayDates = weekDates.filter(
    (d) => d.getFullYear() === selectedYear && d.getMonth() + 1 === selectedMonth
  );

  // メンバー取得（有効メンバーのみ）
  useEffect(() => {
    fetch("/api/init", { method: "POST" })
      .then(() => fetch("/api/members"))
      .then((r) => r.json())
      .then((data: Member[]) => setMembers(data.filter((m) => m.is_active)))
      .catch(() => setError("メンバー情報の取得に失敗しました"));
  }, []);

  // 稼働可能時間データ取得
  const fetchHours = useCallback(async () => {
    if (monthDates.length === 0) return;
    setLoading(true);
    try {
      const startDate = formatDateStr(monthDates[0]);
      const endDate = formatDateStr(monthDates[monthDates.length - 1]);
      const res = await fetch(`/api/available-hours?start_date=${startDate}&end_date=${endDate}`);
      const data = await res.json();

      const newHoursData: Record<number, Record<string, number>> = {};
      for (const memberData of data) {
        newHoursData[memberData.member_id] = {};
        for (const h of memberData.hours) {
          newHoursData[memberData.member_id][h.date] = h.hours;
        }
      }
      setHoursData(newHoursData);
    } catch {
      setError("稼働可能時間の取得に失敗しました");
    } finally {
      setLoading(false);
    }
  }, [selectedYear, selectedMonth]);

  useEffect(() => {
    fetchHours();
  }, [fetchHours]);

  // 値変更
  function handleChange(memberId: number, date: string, value: string) {
    const hours = value === "" ? 0 : parseFloat(value);
    if (isNaN(hours) || hours < 0) return;

    setHoursData((prev) => ({
      ...prev,
      [memberId]: { ...prev[memberId], [date]: hours },
    }));
  }

  // メンバー行の保存
  async function handleSave(memberId: number) {
    setSaving(memberId);
    try {
      const memberHours = hoursData[memberId] || {};
      const hours = monthDates.map((d) => ({
        date: formatDateStr(d),
        hours: memberHours[formatDateStr(d)] ?? 0,
      }));

      const res = await fetch("/api/available-hours", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ member_id: memberId, hours }),
      });

      const json = await res.json();
      if (!json.success) throw new Error(json.error);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(null);
    }
  }

  // 前週/次週移動
  function moveWeek(offset: number) {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + offset * 7);
    setCurrentDate(d);
    // 月をまたぐ場合は月も更新
    if (d.getMonth() + 1 !== selectedMonth || d.getFullYear() !== selectedYear) {
      setSelectedYear(d.getFullYear());
      setSelectedMonth(d.getMonth() + 1);
    }
  }

  // 月変更
  function handleMonthChange(year: number, month: number) {
    setSelectedYear(year);
    setSelectedMonth(month);
    // その月の第1週に移動
    setCurrentDate(new Date(year, month - 1, 1));
  }

  // 週計算
  function weekTotal(memberId: number): number {
    const mh = hoursData[memberId] || {};
    return displayDates.reduce((sum, d) => sum + (mh[formatDateStr(d)] ?? 0), 0);
  }

  // 月計算
  function monthTotal(memberId: number): number {
    const mh = hoursData[memberId] || {};
    return monthDates.reduce((sum, d) => sum + (mh[formatDateStr(d)] ?? 0), 0);
  }

  // 週選択肢
  const weekOptions: { label: string; date: Date }[] = [];
  {
    const firstDay = new Date(selectedYear, selectedMonth - 1, 1);
    const lastDay = new Date(selectedYear, selectedMonth, 0);
    let d = new Date(firstDay);
    while (d <= lastDay) {
      const wk = getWeekDates(d);
      const start = wk[0];
      const end = wk[6];
      weekOptions.push({
        label: `${start.getMonth() + 1}/${start.getDate()}〜${end.getMonth() + 1}/${end.getDate()}`,
        date: new Date(d),
      });
      d = new Date(d);
      d.setDate(d.getDate() + 7);
      // 重複回避
      while (d.getDay() !== 1 && d <= lastDay) {
        d.setDate(d.getDate() + 1);
      }
    }
  }

  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>稼働可能時間</h2>

      {/* 月・週の選択 */}
      <div style={{ display: "flex", gap: 12, marginBottom: 16, alignItems: "center", flexWrap: "wrap" }}>
        <label style={{ fontSize: 13 }}>
          月:
          <select
            className="select"
            style={{ marginLeft: 4 }}
            value={`${selectedYear}-${selectedMonth}`}
            onChange={(e) => {
              const [y, m] = e.target.value.split("-").map(Number);
              handleMonthChange(y, m);
            }}
          >
            {[-2, -1, 0, 1, 2, 3].map((offset) => {
              const d = new Date();
              d.setMonth(d.getMonth() + offset);
              const y = d.getFullYear();
              const m = d.getMonth() + 1;
              return (
                <option key={`${y}-${m}`} value={`${y}-${m}`}>
                  {y}年{m}月
                </option>
              );
            })}
          </select>
        </label>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button className="btn btn-secondary btn-sm" onClick={() => moveWeek(-1)}>
            ◀ 前週
          </button>
          <span style={{ fontSize: 13, fontWeight: 600, minWidth: 140, textAlign: "center" }}>
            {displayDates.length > 0
              ? `${displayDates[0].getMonth() + 1}/${displayDates[0].getDate()} 〜 ${displayDates[displayDates.length - 1].getMonth() + 1}/${displayDates[displayDates.length - 1].getDate()}`
              : "-"
            }
          </span>
          <button className="btn btn-secondary btn-sm" onClick={() => moveWeek(1)}>
            次週 ▶
          </button>
        </div>
      </div>

      {/* テーブル */}
      {loading ? (
        <div style={{ padding: 40, textAlign: "center" }}>
          <span className="spinner" style={{ width: 24, height: 24 }} />
        </div>
      ) : (
        <table>
          <thead>
            <tr>
              <th style={{ width: 120 }}>メンバー</th>
              {displayDates.map((d) => (
                <th key={formatDateStr(d)} style={{ width: 70, textAlign: "center" }}>
                  {d.getDate()}({DAY_NAMES[d.getDay()]})
                </th>
              ))}
              <th style={{ width: 70, textAlign: "center" }}>週計</th>
              <th style={{ width: 70, textAlign: "center" }}>月計</th>
              <th style={{ width: 60 }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => (
              <tr key={member.id}>
                <td style={{ fontWeight: 500 }}>{member.name}</td>
                {displayDates.map((d) => {
                  const dateStr = formatDateStr(d);
                  const val = hoursData[member.id]?.[dateStr] ?? 0;
                  const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                  const defaultH = member.default_hours_per_day;
                  return (
                    <td key={dateStr} style={{ textAlign: "center", background: isWeekend ? "#f1f5f9" : undefined }}>
                      <input
                        className="input"
                        type="number"
                        step="0.5"
                        min="0"
                        max="24"
                        style={{ width: 50, textAlign: "center", fontSize: 13, padding: "3px" }}
                        value={val || ""}
                        placeholder={defaultH != null ? String(defaultH) : "0"}
                        onChange={(e) => handleChange(member.id, dateStr, e.target.value)}
                      />
                    </td>
                  );
                })}
                <td style={{ textAlign: "center", fontWeight: 600, fontSize: 13 }}>
                  {weekTotal(member.id)}h
                </td>
                <td style={{ textAlign: "center", fontWeight: 600, fontSize: 13 }}>
                  {monthTotal(member.id)}h
                </td>
                <td style={{ display: "flex", gap: 4 }}>
                  {member.default_hours_per_day != null && (
                    <button
                      className="btn btn-secondary btn-sm"
                      title="平日の未入力セルに標準稼働時間を適用"
                      onClick={() => {
                        const updated = { ...(hoursData[member.id] || {}) };
                        for (const d of displayDates) {
                          if (d.getDay() !== 0 && d.getDay() !== 6) {
                            const ds = formatDateStr(d);
                            if (!updated[ds]) updated[ds] = member.default_hours_per_day!;
                          }
                        }
                        setHoursData((prev) => ({ ...prev, [member.id]: updated }));
                      }}
                    >
                      初期値
                    </button>
                  )}
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => handleSave(member.id)}
                    disabled={saving === member.id}
                  >
                    {saving === member.id ? <span className="spinner" /> : "保存"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {error && <ErrorDialog message={error} onClose={() => setError(null)} />}
    </div>
  );
}
