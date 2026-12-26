/**
 * データベース初期化・アクセスモジュール
 *
 * SQLite（better-sqlite3）をシングルトンで管理する。
 * GitLabのキャッシュ + 拡張情報（見積もり/実績時間）の保存場所。
 */
import Database from "better-sqlite3";
import path from "path";

let db: Database.Database | null = null;

/** データベースインスタンスを取得する（初回呼び出しでテーブル作成） */
export function getDb(): Database.Database {
  if (db) return db;

  const dbPath = path.join(process.cwd(), "data", "pm.db");
  db = new Database(dbPath);

  // WALモード有効化（パフォーマンス向上）
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  initTables(db);
  return db;
}

/** テーブル作成（存在しなければ作成） */
function initTables(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gitlab_project_id INTEGER NOT NULL UNIQUE,
      name TEXT NOT NULL,
      synced_at TEXT
    );

    CREATE TABLE IF NOT EXISTS issues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gitlab_iid INTEGER NOT NULL,
      project_id INTEGER NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL,
      status TEXT NOT NULL,
      assignee_ids TEXT,
      due_date TEXT,
      milestone TEXT,
      labels TEXT,
      updated_at TEXT,
      synced_at TEXT,
      UNIQUE(project_id, gitlab_iid)
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gitlab_iid INTEGER NOT NULL,
      project_id INTEGER NOT NULL REFERENCES projects(id),
      parent_issue_id INTEGER REFERENCES issues(id),
      title TEXT NOT NULL,
      status TEXT NOT NULL,
      assignee_ids TEXT,
      start_date TEXT,
      due_date TEXT,
      labels TEXT,
      estimate_hours REAL,
      spent_hours REAL,
      updated_at TEXT,
      synced_at TEXT,
      UNIQUE(project_id, gitlab_iid)
    );

    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gitlab_user_id INTEGER NOT NULL UNIQUE,
      name TEXT NOT NULL,
      username TEXT NOT NULL,
      default_hours_per_day REAL,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS available_hours (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL REFERENCES members(id),
      date TEXT NOT NULL,
      hours REAL NOT NULL DEFAULT 0,
      UNIQUE(member_id, date)
    );

    CREATE TABLE IF NOT EXISTS daily_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      project_id INTEGER NOT NULL REFERENCES projects(id),
      milestone TEXT,
      label TEXT,
      total_count INTEGER NOT NULL,
      closed_count INTEGER NOT NULL,
      UNIQUE(date, project_id, milestone, label)
    );

    -- membersテーブルのカラム追加（既存DBへのマイグレーション）
    -- SQLiteはIF NOT EXISTSがALTER TABLEに使えないのでPRAGMAで確認
  `);

  // membersテーブルに新カラムがなければ追加
  const cols = db.pragma("table_info(members)") as { name: string }[];
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has("default_hours_per_day")) {
    db.exec("ALTER TABLE members ADD COLUMN default_hours_per_day REAL");
  }
  if (!colNames.has("is_active")) {
    db.exec("ALTER TABLE members ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1");
  }

  db.exec(`
    -- パフォーマンス用インデックス
    CREATE INDEX IF NOT EXISTS idx_tasks_parent_issue_id ON tasks(parent_issue_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
    CREATE INDEX IF NOT EXISTS idx_tasks_project_status ON tasks(project_id, status);
    CREATE INDEX IF NOT EXISTS idx_issues_project_status ON issues(project_id, status);
    CREATE INDEX IF NOT EXISTS idx_issues_milestone ON issues(milestone);
    CREATE INDEX IF NOT EXISTS idx_available_hours_date ON available_hours(member_id, date);
    CREATE INDEX IF NOT EXISTS idx_snapshots_date ON daily_snapshots(project_id, date);
  `);
}
