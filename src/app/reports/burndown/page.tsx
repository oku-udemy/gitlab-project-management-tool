/**
 * レポート3: バーンダウンチャート
 *
 * 設計書8.4に基づく。
 * - 縦軸: Open状態のIssue+Task数
 * - 日次スナップショットからデータ取得
 * - 終了予測日を線形予測で表示
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Legend,
} from "recharts";
import ErrorDialog from "@/components/ErrorDialog";

interface BurndownData {
  data: { date: string; remaining: number; ideal: number }[];
  predicted_end_date: string | null;
}

export default function BurndownPage() {
  const [chartData, setChartData] = useState<BurndownData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // フィルタ
  const [milestones, setMilestones] = useState<{ title: string }[]>([]);
  const [labels, setLabels] = useState<{ name: string }[]>([]);
  const [filterMs, setFilterMs] = useState("");
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("2027-01-01");
  const [endDate, setEndDate] = useState("2027-01-31");

  // 初期化
  useEffect(() => {
    Promise.all([
      fetch("/api/init", { method: "POST" }),
      fetch("/api/milestones").then((r) => r.json()),
      fetch("/api/labels").then((r) => r.json()),
    ]).then(([, ms, lbl]) => {
      setMilestones(ms);
      setLabels(lbl);
    });
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterMs) params.set("milestone", filterMs);
      if (selectedLabels.length > 0) params.set("labels", selectedLabels.join(","));
      params.set("start_date", startDate);
      params.set("end_date", endDate);

      const res = await fetch(`/api/reports/burndown?${params}`);
      const json = await res.json();
      setChartData(json);
    } catch {
      setError("データの取得に失敗しました");
    } finally {
      setLoading(false);
    }
  }, [filterMs, selectedLabels, startDate, endDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ラベルチェックボックスの切り替え
  function toggleLabel(labelName: string) {
    setSelectedLabels((prev) =>
      prev.includes(labelName)
        ? prev.filter((l) => l !== labelName)
        : [...prev, labelName]
    );
  }

  // 日付のフォーマット（チャート用）
  function formatTick(dateStr: string): string {
    const d = new Date(dateStr);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }

  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>バーンダウンチャート</h2>

      {/* フィルタ */}
      <div style={{ display: "flex", gap: 16, marginBottom: 20, alignItems: "flex-start", flexWrap: "wrap" }}>
        <label style={{ fontSize: 13 }}>
          マイルストーン:
          <select className="select" style={{ marginLeft: 4 }} value={filterMs} onChange={(e) => setFilterMs(e.target.value)}>
            <option value="">全体</option>
            {milestones.map((m) => <option key={m.title} value={m.title}>{m.title}</option>)}
          </select>
        </label>

        <div style={{ fontSize: 13 }}>
          <span>ラベル:</span>
          <div style={{ display: "flex", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
            {labels
              .filter((l) => !["To Do", "In Progress", "In Review"].includes(l.name))
              .map((l) => (
                <label key={l.name} style={{ display: "flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={selectedLabels.includes(l.name)}
                    onChange={() => toggleLabel(l.name)}
                  />
                  {l.name}
                </label>
              ))}
          </div>
        </div>

        <label style={{ fontSize: 13 }}>
          期間:
          <input
            className="input"
            type="date"
            style={{ marginLeft: 4, fontSize: 13 }}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <span style={{ margin: "0 4px" }}>〜</span>
          <input
            className="input"
            type="date"
            style={{ fontSize: 13 }}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </label>
      </div>

      {/* 終了予測 */}
      {chartData?.predicted_end_date && (
        <div
          style={{
            display: "inline-block",
            padding: "8px 16px",
            background: "#fef3c7",
            borderRadius: 8,
            marginBottom: 16,
            fontSize: 14,
          }}
        >
          <span style={{ fontWeight: 600 }}>終了予測: </span>
          {chartData.predicted_end_date}
        </div>
      )}

      {/* チャート */}
      {loading ? (
        <div style={{ padding: 60, textAlign: "center" }}>
          <span className="spinner" style={{ width: 24, height: 24 }} />
        </div>
      ) : chartData && chartData.data.length > 0 ? (
        <div style={{ width: "100%", height: 400, background: "white", borderRadius: 8, padding: "16px 8px", border: "1px solid var(--border)" }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData.data} margin={{ top: 10, right: 30, left: 10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="date"
                tickFormatter={formatTick}
                fontSize={12}
                tick={{ fill: "#64748b" }}
                interval="preserveStartEnd"
              />
              <YAxis
                fontSize={12}
                tick={{ fill: "#64748b" }}
                label={{ value: "残数", angle: -90, position: "insideLeft", fill: "#64748b", fontSize: 12 }}
              />
              <Tooltip
                labelFormatter={(label) => `日付: ${label}`}
                formatter={(value: number, name: string) => [
                  `${value}件`,
                  name === "remaining" ? "実績" : "理想",
                ]}
                contentStyle={{ fontSize: 13, borderRadius: 8 }}
              />
              <Legend
                formatter={(value) => (value === "remaining" ? "実績" : "理想線")}
                wrapperStyle={{ fontSize: 13 }}
              />
              <Line
                type="monotone"
                dataKey="ideal"
                stroke="#94a3b8"
                strokeWidth={2}
                strokeDasharray="8 4"
                dot={false}
                name="ideal"
              />
              <Line
                type="monotone"
                dataKey="remaining"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={{ r: 3, fill: "#3b82f6" }}
                activeDot={{ r: 5 }}
                name="remaining"
              />
              <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="5 5" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p style={{ color: "#64748b", fontSize: 14, textAlign: "center", padding: 40 }}>
          データがありません
        </p>
      )}

      {error && <ErrorDialog message={error} onClose={() => setError(null)} />}
    </div>
  );
}
