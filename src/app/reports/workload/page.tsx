/**
 * レポート1: メンバー別稼働状況
 *
 * 設計書8.2に基づく。
 * 月単位/週単位で切替可能。
 * - 稼働可能: available_hoursの合計
 * - 見積合計: Taskのestimate_hours合計
 * - 実績合計: Taskのspent_hours合計
 * - 空き: 稼働可能 − 見積合計
 * - 稼働率: 見積合計 ÷ 稼働可能
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import ErrorDialog from "@/components/ErrorDialog";
import { MemberWorkload } from "@/types";

/** 月の開始日・終了日を返す */
function getMonthRange(year: number, month: number): { start: string; end: string } {
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const end = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return { start, end };
}

/** 週の開始日（月曜）・終了日（日曜）を返す */
function getWeekRange(baseDate: Date): { start: string; end: string } {
  const d = new Date(baseDate);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);

  const start = d.toISOString().slice(0, 10);
  const endDate = new Date(d);
  endDate.setDate(endDate.getDate() + 6);
  const end = endDate.toISOString().slice(0, 10);
  return { start, end };
}

export default function WorkloadPage() {
  const [data, setData] = useState<MemberWorkload[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 期間設定
  const [periodType, setPeriodType] = useState<"month" | "week">("month");
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [weekBase, setWeekBase] = useState(new Date());

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      let start: string, end: string;
      if (periodType === "month") {
        ({ start, end } = getMonthRange(selectedYear, selectedMonth));
      } else {
        ({ start, end } = getWeekRange(weekBase));
      }

      const res = await fetch(`/api/reports/workload?start_date=${start}&end_date=${end}`);
      const json = await res.json();
      setData(json);
    } catch {
      setError("データの取得に失敗しました");
    } finally {
      setLoading(false);
    }
  }, [periodType, selectedYear, selectedMonth, weekBase]);

  useEffect(() => {
    // 初期化
    fetch("/api/init", { method: "POST" }).then(fetchData);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // 稼働率のバーの色
  function rateColor(rate: number | null): string {
    if (rate == null) return "#e2e8f0";
    if (rate >= 90) return "#ef4444";
    if (rate >= 70) return "#f59e0b";
    return "#22c55e";
  }

  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>メンバー別稼働状況</h2>

      {/* 期間選択 */}
      <div style={{ display: "flex", gap: 12, marginBottom: 16, alignItems: "center", flexWrap: "wrap" }}>
        <label style={{ fontSize: 13 }}>
          表示期間:
          <select
            className="select"
            style={{ marginLeft: 4 }}
            value={periodType}
            onChange={(e) => setPeriodType(e.target.value as "month" | "week")}
          >
            <option value="month">月単位</option>
            <option value="week">週単位</option>
          </select>
        </label>

        {periodType === "month" ? (
          <select
            className="select"
            value={`${selectedYear}-${selectedMonth}`}
            onChange={(e) => {
              const [y, m] = e.target.value.split("-").map(Number);
              setSelectedYear(y);
              setSelectedMonth(m);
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
        ) : (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                const d = new Date(weekBase);
                d.setDate(d.getDate() - 7);
                setWeekBase(d);
              }}
            >
              ◀ 前週
            </button>
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              {(() => {
                const { start, end } = getWeekRange(weekBase);
                return `${start} 〜 ${end}`;
              })()}
            </span>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                const d = new Date(weekBase);
                d.setDate(d.getDate() + 7);
                setWeekBase(d);
              }}
            >
              次週 ▶
            </button>
          </div>
        )}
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
              <th>メンバー</th>
              <th style={{ textAlign: "right" }}>稼働可能</th>
              <th style={{ textAlign: "right" }}>見積合計</th>
              <th style={{ textAlign: "right" }}>実績合計</th>
              <th style={{ textAlign: "right" }}>空き</th>
              <th style={{ width: 180 }}>稼働率</th>
            </tr>
          </thead>
          <tbody>
            {data.map((w) => (
              <tr key={w.member_id}>
                <td style={{ fontWeight: 500 }}>{w.member_name}</td>
                <td style={{ textAlign: "right" }}>
                  {w.available_hours != null ? `${w.available_hours}h` : "-"}
                </td>
                <td style={{ textAlign: "right" }}>
                  {w.estimate_total != null ? `${w.estimate_total}h` : "-"}
                </td>
                <td style={{ textAlign: "right" }}>
                  {w.spent_total != null ? `${w.spent_total}h` : "-"}
                </td>
                <td style={{ textAlign: "right" }}>
                  {w.free_hours != null ? `${w.free_hours}h` : "-"}
                </td>
                <td>
                  {w.utilization_rate != null ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div
                        style={{
                          flex: 1,
                          height: 8,
                          background: "#e2e8f0",
                          borderRadius: 4,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.min(w.utilization_rate, 100)}%`,
                            height: "100%",
                            background: rateColor(w.utilization_rate),
                            borderRadius: 4,
                            transition: "width 0.3s",
                          }}
                        />
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 600, minWidth: 40, textAlign: "right" }}>
                        {w.utilization_rate}%
                      </span>
                    </div>
                  ) : (
                    <span style={{ color: "#94a3b8" }}>-</span>
                  )}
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
