/**
 * バーンダウンチャートデータAPI
 *
 * GET: 日次スナップショットからバーンダウンデータを返す
 * - 残数（Open状態のIssue+Task数）の推移
 * - 終了予測日（線形予測）
 */
import { NextRequest, NextResponse } from "next/server";
import { ensureProject } from "@/lib/sync";
import { getBurndownData, seedSnapshots } from "@/lib/snapshot";

export async function GET(request: NextRequest) {
  try {
    const projectId = ensureProject();
    seedSnapshots();

    const params = request.nextUrl.searchParams;
    const milestone = params.get("milestone") || undefined;
    const labelsParam = params.get("labels") || undefined;
    const startDate = params.get("start_date");
    const endDate = params.get("end_date");

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: "start_date and end_date are required" },
        { status: 400 }
      );
    }

    const labels = labelsParam ? labelsParam.split(",") : undefined;

    const data = getBurndownData(projectId, {
      milestone,
      labels,
      startDate,
      endDate,
    });

    // 終了予測日の計算（線形予測）
    let predictedEndDate: string | null = null;
    if (data.length >= 2) {
      const first = data[0];
      const last = data[data.length - 1];

      if (first.remaining > last.remaining && last.remaining > 0) {
        const daySpan =
          (new Date(last.date).getTime() - new Date(first.date).getTime()) /
          (1000 * 60 * 60 * 24);
        const burnRate = (first.remaining - last.remaining) / daySpan;

        if (burnRate > 0) {
          const daysToZero = last.remaining / burnRate;
          const endDateObj = new Date(last.date);
          endDateObj.setDate(endDateObj.getDate() + Math.ceil(daysToZero));
          predictedEndDate = endDateObj.toISOString().slice(0, 10);
        }
      }
    }

    // 理想線（Ideal Line）: 初日の残数から最終日の0へ直線的に減少
    const totalDays =
      (new Date(endDate).getTime() - new Date(startDate).getTime()) /
      (1000 * 60 * 60 * 24);
    const initialRemaining = data.length > 0 ? data[0].remaining : 0;

    const dataWithIdeal = data.map((d) => {
      const elapsed =
        (new Date(d.date).getTime() - new Date(startDate).getTime()) /
        (1000 * 60 * 60 * 24);
      const ideal =
        totalDays > 0
          ? Math.max(0, Math.round((1 - elapsed / totalDays) * initialRemaining * 10) / 10)
          : initialRemaining;
      return { ...d, ideal };
    });

    return NextResponse.json({
      data: dataWithIdeal,
      predicted_end_date: predictedEndDate,
    });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
