/**
 * 日次スナップショット・稼働可能時間のシードモジュール
 *
 * daily_snapshotsテーブルへの記録処理。
 * 本番ではcronで毎日実行するが、開発時はスタブデータを投入する。
 */
import { getDb } from "./db";
import { ensureProject } from "./sync";
import { generateStubSnapshots, generateStubAvailableHours } from "./gitlab-stub";

/** スタブのスナップショットデータをDBに投入する */
export function seedSnapshots(): void {
  const db = getDb();
  const projectId = ensureProject();

  // 既存データがあればスキップ
  const count = db
    .prepare("SELECT COUNT(*) as cnt FROM daily_snapshots WHERE project_id = ?")
    .get(projectId) as { cnt: number };

  if (count.cnt > 0) return;

  const snapshots = generateStubSnapshots(projectId);

  const stmt = db.prepare(`
    INSERT OR IGNORE INTO daily_snapshots (date, project_id, milestone, label, total_count, closed_count)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const transaction = db.transaction(() => {
    for (const s of snapshots) {
      stmt.run(s.date, s.project_id, s.milestone, s.label, s.total_count, s.closed_count);
    }
  });

  transaction();
}

/** スタブの稼働可能時間データをDBに投入する */
export function seedAvailableHours(): void {
  const db = getDb();

  // 既存データがあればスキップ
  const count = db
    .prepare("SELECT COUNT(*) as cnt FROM available_hours")
    .get() as { cnt: number };

  if (count.cnt > 0) return;

  const hours = generateStubAvailableHours();

  const stmt = db.prepare(`
    INSERT OR IGNORE INTO available_hours (member_id, date, hours)
    VALUES ((SELECT id FROM members WHERE gitlab_user_id = ?), ?, ?)
  `);

  const transaction = db.transaction(() => {
    for (const h of hours) {
      stmt.run(h.member_gitlab_user_id, h.date, h.hours);
    }
  });

  transaction();
}

/** バーンダウンチャート用のデータを取得する */
export function getBurndownData(
  projectId: number,
  options: {
    milestone?: string;
    labels?: string[];
    startDate: string;
    endDate: string;
  }
): { date: string; remaining: number }[] {
  const db = getDb();

  // ラベル指定時はOR条件（複数ラベルのいずれか）
  if (options.labels && options.labels.length > 0) {
    const placeholders = options.labels.map(() => "?").join(",");
    const rows = db
      .prepare(
        `SELECT date, SUM(total_count - closed_count) as remaining
         FROM daily_snapshots
         WHERE project_id = ?
           AND date >= ? AND date <= ?
           AND milestone ${options.milestone ? "= ?" : "IS NULL"}
           AND label IN (${placeholders})
         GROUP BY date
         ORDER BY date`
      )
      .all(
        projectId,
        options.startDate,
        options.endDate,
        ...(options.milestone ? [options.milestone] : []),
        ...options.labels
      ) as { date: string; remaining: number }[];

    return rows;
  }

  // ラベル未指定: 全体データ
  const rows = db
    .prepare(
      `SELECT date, (total_count - closed_count) as remaining
       FROM daily_snapshots
       WHERE project_id = ?
         AND date >= ? AND date <= ?
         AND milestone ${options.milestone ? "= ?" : "IS NULL"}
         AND label IS NULL
       ORDER BY date`
    )
    .all(
      projectId,
      options.startDate,
      options.endDate,
      ...(options.milestone ? [options.milestone] : [])
    ) as { date: string; remaining: number }[];

  return rows;
}
