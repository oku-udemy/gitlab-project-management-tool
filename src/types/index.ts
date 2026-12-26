/**
 * GitLab PJ管理システム 型定義
 *
 * GitLabのIssue/Task、メンバー、レポート等の型を定義する。
 * GitLabのAPIレスポンスとローカルDB両方の構造をカバーする。
 */

// ---------------------------------------------------------------------------
// GitLab API レスポンス型
// ---------------------------------------------------------------------------

/** GitLab APIから返されるユーザー情報 */
export interface GitLabUser {
  id: number;
  name: string;
  username: string;
}

/** GitLab APIから返されるマイルストーン情報 */
export interface GitLabMilestone {
  id: number;
  iid: number;
  title: string;
  state: string;
  due_date: string | null;
  start_date: string | null;
}

/** GitLab APIから返されるラベル情報 */
export interface GitLabLabel {
  id: number;
  name: string;
  color: string;
  description: string;
}

/** GitLab APIから返されるIssue/Task情報 */
export interface GitLabIssue {
  iid: number;
  title: string;
  state: "opened" | "closed";
  assignees: GitLabUser[];
  due_date: string | null;
  start_date?: string | null;
  milestone: GitLabMilestone | null;
  labels: string[];
  updated_at: string;
  description: string | null;
  issue_type: "issue" | "task";
}

// ---------------------------------------------------------------------------
// ローカルDB 型（キャッシュ）
// ---------------------------------------------------------------------------

/** プロジェクト */
export interface Project {
  id: number;
  gitlab_project_id: number;
  name: string;
  synced_at: string | null;
}

/** Issue（DBキャッシュ） */
export interface Issue {
  id: number;
  gitlab_iid: number;
  project_id: number;
  title: string;
  status: "opened" | "closed";
  assignee_ids: string;      // JSON配列文字列
  due_date: string | null;
  milestone: string | null;
  labels: string;            // JSON配列文字列
  updated_at: string | null;
  synced_at: string | null;
}

/** Task（DBキャッシュ） */
export interface Task {
  id: number;
  gitlab_iid: number;
  project_id: number;
  parent_issue_id: number | null;
  title: string;
  status: "opened" | "closed";
  assignee_ids: string;      // JSON配列文字列
  start_date: string | null;
  due_date: string | null;
  labels: string;            // JSON配列文字列
  estimate_hours: number | null;
  spent_hours: number | null;
  updated_at: string | null;
  synced_at: string | null;
}

/** メンバー */
export interface Member {
  id: number;
  gitlab_user_id: number;
  name: string;
  username: string;
  default_hours_per_day: number | null;
  is_active: number; // 1=有効, 0=無効
}

/** 稼働可能時間 */
export interface AvailableHour {
  id: number;
  member_id: number;
  date: string;
  hours: number;
}

/** 日次スナップショット */
export interface DailySnapshot {
  id: number;
  date: string;
  project_id: number;
  milestone: string | null;
  label: string | null;
  total_count: number;
  closed_count: number;
}

// ---------------------------------------------------------------------------
// API表示用（フロントエンドに返す整形済みデータ）
// ---------------------------------------------------------------------------

/** Issue一覧用（Task一覧を含む） */
export interface IssueWithTasks extends Issue {
  tasks: Task[];
  assignee_names: string[];
}

/** フィルタ条件 */
export interface FilterParams {
  milestone?: string;
  label?: string;
  status?: string;
  assignee?: string;
  page?: number;
  per_page?: number;
}

/** ページネーション情報 */
export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
}

// ---------------------------------------------------------------------------
// レポート用
// ---------------------------------------------------------------------------

/** メンバー別稼働状況 */
export interface MemberWorkload {
  member_id: number;
  member_name: string;
  available_hours: number | null;
  estimate_total: number | null;
  spent_total: number | null;
  free_hours: number | null;
  utilization_rate: number | null;
}

/** カンバンカード */
export interface KanbanCard {
  gitlab_iid: number;
  title: string;
  assignee_names: string[];
  due_date: string | null;
  is_overdue: boolean;
  type: "issue" | "task";
}

/** カンバン列 */
export interface KanbanColumn {
  label: string;
  order: number;
  cards: KanbanCard[];
}

/** バーンダウンデータポイント */
export interface BurndownPoint {
  date: string;
  remaining: number;
}

// ---------------------------------------------------------------------------
// 設定ファイル型
// ---------------------------------------------------------------------------

/** config.yaml の型 */
export interface AppConfig {
  gitlab: {
    url: string;
    token: string;
    project_id: number;
  };
  kanban: {
    columns: { label: string; order: number }[];
  };
  members: {
    gitlab_user_id: number;
    name: string;
    username: string;
  }[];
  snapshot: {
    cron: string;
  };
}
