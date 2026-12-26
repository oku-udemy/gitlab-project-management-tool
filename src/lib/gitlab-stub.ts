/**
 * GitLab APIスタブデータ
 *
 * 実際のGitLab APIの代わりにダミーデータを返す。
 * 実環境接続時はこのファイルをgitlab-client.tsから切り離す。
 */
import { GitLabIssue, GitLabMilestone, GitLabLabel, GitLabUser } from "@/types";

// ---------------------------------------------------------------------------
// マイルストーン
// ---------------------------------------------------------------------------
export const STUB_MILESTONES: GitLabMilestone[] = [
  { id: 1, iid: 1, title: "v1.0", state: "active", due_date: "2027-03-31", start_date: "2027-01-01" },
  { id: 2, iid: 2, title: "v1.1", state: "active", due_date: "2027-06-30", start_date: "2027-04-01" },
  { id: 3, iid: 3, title: "v2.0", state: "active", due_date: "2027-12-31", start_date: "2027-07-01" },
];

// ---------------------------------------------------------------------------
// ラベル
// ---------------------------------------------------------------------------
export const STUB_LABELS: GitLabLabel[] = [
  { id: 100, name: "backend", color: "#428BCA", description: "バックエンド関連" },
  { id: 101, name: "frontend", color: "#44AD8E", description: "フロントエンド関連" },
  { id: 102, name: "infra", color: "#E24329", description: "インフラ関連" },
  { id: 103, name: "To Do", color: "#F0AD4E", description: "着手前" },
  { id: 104, name: "In Progress", color: "#5BC0DE", description: "進行中" },
  { id: 105, name: "In Review", color: "#9B59B6", description: "レビュー中" },
];

// ---------------------------------------------------------------------------
// メンバー
// ---------------------------------------------------------------------------
export const STUB_MEMBERS: GitLabUser[] = [
  { id: 10, name: "田中太郎", username: "tanaka" },
  { id: 11, name: "山田花子", username: "yamada" },
  { id: 12, name: "佐藤一郎", username: "sato" },
  { id: 13, name: "鈴木次郎", username: "suzuki" },
];

// ---------------------------------------------------------------------------
// Issue一覧
// ---------------------------------------------------------------------------
export const STUB_ISSUES: GitLabIssue[] = [
  {
    iid: 10,
    title: "ログイン機能の実装",
    state: "opened",
    assignees: [STUB_MEMBERS[0]],
    due_date: "2027-01-31",
    milestone: STUB_MILESTONES[0],
    labels: ["backend"],
    updated_at: "2027-01-10T15:30:00.000+09:00",
    description: "ログイン機能を実装する。認証方式はJWT。",
    issue_type: "issue",
  },
  {
    iid: 11,
    title: "API設計",
    state: "opened",
    assignees: [STUB_MEMBERS[2]],
    due_date: "2027-02-15",
    milestone: STUB_MILESTONES[0],
    labels: ["backend"],
    updated_at: "2027-01-08T10:00:00.000+09:00",
    description: "REST APIのエンドポイント設計書を作成する。",
    issue_type: "issue",
  },
  {
    iid: 12,
    title: "デプロイ設定",
    state: "opened",
    assignees: [],
    due_date: "2027-03-01",
    milestone: STUB_MILESTONES[0],
    labels: ["infra"],
    updated_at: "2027-01-05T09:00:00.000+09:00",
    description: "Docker + CI/CDパイプラインの構築。",
    issue_type: "issue",
  },
  {
    iid: 13,
    title: "フロントエンド基盤構築",
    state: "opened",
    assignees: [STUB_MEMBERS[1]],
    due_date: "2027-02-28",
    milestone: STUB_MILESTONES[0],
    labels: ["frontend"],
    updated_at: "2027-01-12T14:00:00.000+09:00",
    description: "Next.jsのプロジェクト構成とコンポーネント設計。",
    issue_type: "issue",
  },
  {
    iid: 14,
    title: "ユーザー管理機能",
    state: "opened",
    assignees: [STUB_MEMBERS[0], STUB_MEMBERS[2]],
    due_date: "2027-03-15",
    milestone: STUB_MILESTONES[0],
    labels: ["backend", "frontend"],
    updated_at: "2027-01-11T11:00:00.000+09:00",
    description: "ユーザーCRUD機能の実装。",
    issue_type: "issue",
  },
  {
    iid: 15,
    title: "通知機能",
    state: "closed",
    assignees: [STUB_MEMBERS[3]],
    due_date: "2027-01-15",
    milestone: STUB_MILESTONES[0],
    labels: ["backend"],
    updated_at: "2027-01-15T18:00:00.000+09:00",
    description: "メール通知とSlack連携。",
    issue_type: "issue",
  },
  {
    iid: 16,
    title: "パフォーマンス最適化",
    state: "opened",
    assignees: [STUB_MEMBERS[2]],
    due_date: "2027-04-30",
    milestone: STUB_MILESTONES[1],
    labels: ["backend", "infra"],
    updated_at: "2027-01-09T16:00:00.000+09:00",
    description: "レスポンスタイムの改善とキャッシュ戦略。",
    issue_type: "issue",
  },
  {
    iid: 17,
    title: "テスト自動化",
    state: "opened",
    assignees: [STUB_MEMBERS[1], STUB_MEMBERS[3]],
    due_date: "2027-05-15",
    milestone: STUB_MILESTONES[1],
    labels: ["infra"],
    updated_at: "2027-01-07T08:30:00.000+09:00",
    description: "E2EテストとCI統合。",
    issue_type: "issue",
  },
];

// ---------------------------------------------------------------------------
// Task一覧
// ---------------------------------------------------------------------------
export const STUB_TASKS: GitLabIssue[] = [
  // Issue #10 のTask
  {
    iid: 21,
    title: "JWT認証モジュール実装",
    state: "opened",
    assignees: [STUB_MEMBERS[0]],
    due_date: "2027-01-20",
    start_date: "2027-01-10",
    milestone: null,
    labels: ["backend", "In Progress"],
    updated_at: "2027-01-10T15:30:00.000+09:00",
    description: "JWTベースの認証モジュール\n\n<!-- pm-meta: {\"estimate_hours\": 8, \"spent_hours\": 3} -->",
    issue_type: "task",
  },
  {
    iid: 22,
    title: "ログイン画面UI作成",
    state: "opened",
    assignees: [STUB_MEMBERS[1]],
    due_date: "2027-01-25",
    start_date: "2027-01-15",
    milestone: null,
    labels: ["frontend", "To Do"],
    updated_at: "2027-01-08T10:00:00.000+09:00",
    description: "ログインフォームのUI実装\n\n<!-- pm-meta: {\"estimate_hours\": 4, \"spent_hours\": null} -->",
    issue_type: "task",
  },
  {
    iid: 23,
    title: "パスワードハッシュ処理",
    state: "closed",
    assignees: [STUB_MEMBERS[0]],
    due_date: "2027-01-15",
    start_date: "2027-01-05",
    milestone: null,
    labels: ["backend"],
    updated_at: "2027-01-15T12:00:00.000+09:00",
    description: "bcryptによるパスワードハッシュ\n\n<!-- pm-meta: {\"estimate_hours\": 2, \"spent_hours\": 1.5} -->",
    issue_type: "task",
  },
  // Issue #11 のTask
  {
    iid: 24,
    title: "エンドポイント設計書作成",
    state: "opened",
    assignees: [STUB_MEMBERS[2]],
    due_date: "2027-01-20",
    start_date: "2027-01-10",
    milestone: null,
    labels: ["backend", "In Progress"],
    updated_at: "2027-01-10T09:00:00.000+09:00",
    description: "REST APIエンドポイント一覧と仕様書\n\n<!-- pm-meta: {\"estimate_hours\": 6, \"spent_hours\": 2} -->",
    issue_type: "task",
  },
  {
    iid: 25,
    title: "スキーマ定義",
    state: "opened",
    assignees: [STUB_MEMBERS[0]],
    due_date: "2027-01-25",
    start_date: "2027-01-15",
    milestone: null,
    labels: ["backend", "To Do"],
    updated_at: "2027-01-07T14:00:00.000+09:00",
    description: "DBスキーマの定義とマイグレーション\n\n<!-- pm-meta: {\"estimate_hours\": 4, \"spent_hours\": null} -->",
    issue_type: "task",
  },
  {
    iid: 26,
    title: "認証API実装",
    state: "closed",
    assignees: [STUB_MEMBERS[2]],
    due_date: "2027-01-15",
    start_date: "2027-01-05",
    milestone: null,
    labels: ["backend"],
    updated_at: "2027-01-14T17:00:00.000+09:00",
    description: "認証エンドポイントの実装\n\n<!-- pm-meta: {\"estimate_hours\": 8, \"spent_hours\": 6} -->",
    issue_type: "task",
  },
  // Issue #12 のTask
  {
    iid: 27,
    title: "Dockerfile作成",
    state: "opened",
    assignees: [STUB_MEMBERS[3]],
    due_date: "2027-02-10",
    start_date: "2027-02-01",
    milestone: null,
    labels: ["infra", "To Do"],
    updated_at: "2027-01-05T09:00:00.000+09:00",
    description: "マルチステージビルドのDockerfile\n\n<!-- pm-meta: {\"estimate_hours\": 3, \"spent_hours\": null} -->",
    issue_type: "task",
  },
  {
    iid: 28,
    title: "CI/CDパイプライン構築",
    state: "opened",
    assignees: [STUB_MEMBERS[3]],
    due_date: "2027-02-20",
    start_date: "2027-02-10",
    milestone: null,
    labels: ["infra", "To Do"],
    updated_at: "2027-01-05T09:00:00.000+09:00",
    description: "GitLab CIの設定\n\n<!-- pm-meta: {\"estimate_hours\": 5, \"spent_hours\": null} -->",
    issue_type: "task",
  },
  // Issue #13 のTask
  {
    iid: 29,
    title: "コンポーネント設計",
    state: "opened",
    assignees: [STUB_MEMBERS[1]],
    due_date: "2027-02-10",
    start_date: "2027-01-20",
    milestone: null,
    labels: ["frontend", "In Progress"],
    updated_at: "2027-01-12T14:00:00.000+09:00",
    description: "React コンポーネントの設計書作成\n\n<!-- pm-meta: {\"estimate_hours\": 6, \"spent_hours\": 4} -->",
    issue_type: "task",
  },
  {
    iid: 30,
    title: "共通UIコンポーネント実装",
    state: "opened",
    assignees: [STUB_MEMBERS[1]],
    due_date: "2027-02-20",
    start_date: "2027-02-05",
    milestone: null,
    labels: ["frontend", "To Do"],
    updated_at: "2027-01-12T14:00:00.000+09:00",
    description: "ボタン、テーブル等の共通コンポーネント\n\n<!-- pm-meta: {\"estimate_hours\": 10, \"spent_hours\": null} -->",
    issue_type: "task",
  },
  // Issue #14 のTask
  {
    iid: 31,
    title: "ユーザーCRUD API",
    state: "opened",
    assignees: [STUB_MEMBERS[0]],
    due_date: "2027-02-28",
    start_date: "2027-02-15",
    milestone: null,
    labels: ["backend", "To Do"],
    updated_at: "2027-01-11T11:00:00.000+09:00",
    description: "ユーザー作成・読取・更新・削除API\n\n<!-- pm-meta: {\"estimate_hours\": 8, \"spent_hours\": null} -->",
    issue_type: "task",
  },
  {
    iid: 32,
    title: "ユーザー管理画面",
    state: "opened",
    assignees: [STUB_MEMBERS[2]],
    due_date: "2027-03-10",
    start_date: "2027-02-25",
    milestone: null,
    labels: ["frontend", "To Do"],
    updated_at: "2027-01-11T11:00:00.000+09:00",
    description: "管理画面のUI\n\n<!-- pm-meta: {\"estimate_hours\": 6, \"spent_hours\": null} -->",
    issue_type: "task",
  },
  // Issue #15 のTask（closed）
  {
    iid: 33,
    title: "メール通知実装",
    state: "closed",
    assignees: [STUB_MEMBERS[3]],
    due_date: "2027-01-10",
    start_date: "2027-01-01",
    milestone: null,
    labels: ["backend"],
    updated_at: "2027-01-10T18:00:00.000+09:00",
    description: "SMTP経由のメール通知\n\n<!-- pm-meta: {\"estimate_hours\": 4, \"spent_hours\": 3.5} -->",
    issue_type: "task",
  },
  {
    iid: 34,
    title: "Slack連携",
    state: "closed",
    assignees: [STUB_MEMBERS[3]],
    due_date: "2027-01-14",
    start_date: "2027-01-08",
    milestone: null,
    labels: ["backend"],
    updated_at: "2027-01-14T16:00:00.000+09:00",
    description: "Slack Webhook通知\n\n<!-- pm-meta: {\"estimate_hours\": 3, \"spent_hours\": 2.5} -->",
    issue_type: "task",
  },
];

// ---------------------------------------------------------------------------
// 親子関係マッピング（Task iid → 親Issue iid）
// ---------------------------------------------------------------------------
export const STUB_PARENT_MAP: Record<number, number> = {
  21: 10, 22: 10, 23: 10,  // Issue #10 のTask
  24: 11, 25: 11, 26: 11,  // Issue #11 のTask
  27: 12, 28: 12,           // Issue #12 のTask
  29: 13, 30: 13,           // Issue #13 のTask
  31: 14, 32: 14,           // Issue #14 のTask
  33: 15, 34: 15,           // Issue #15 のTask
};

// ---------------------------------------------------------------------------
// スナップショット（過去30日分のダミーデータ）
// ---------------------------------------------------------------------------
export function generateStubSnapshots(projectId: number): {
  date: string;
  project_id: number;
  milestone: string | null;
  label: string | null;
  total_count: number;
  closed_count: number;
}[] {
  const snapshots: {
    date: string;
    project_id: number;
    milestone: string | null;
    label: string | null;
    total_count: number;
    closed_count: number;
  }[] = [];

  const totalIssuesAndTasks = STUB_ISSUES.length + STUB_TASKS.length;
  const baseDate = new Date("2027-01-01");

  for (let i = 0; i < 30; i++) {
    const date = new Date(baseDate);
    date.setDate(date.getDate() + i);
    const dateStr = date.toISOString().slice(0, 10);

    // クローズ数を徐々に増やす
    const closedCount = Math.min(
      Math.floor(i * 0.6),
      totalIssuesAndTasks
    );

    // 全体
    snapshots.push({
      date: dateStr,
      project_id: projectId,
      milestone: null,
      label: null,
      total_count: totalIssuesAndTasks,
      closed_count: closedCount,
    });

    // v1.0マイルストーン
    snapshots.push({
      date: dateStr,
      project_id: projectId,
      milestone: "v1.0",
      label: null,
      total_count: 20,
      closed_count: Math.min(Math.floor(i * 0.5), 20),
    });

    // backendラベル
    snapshots.push({
      date: dateStr,
      project_id: projectId,
      milestone: null,
      label: "backend",
      total_count: 12,
      closed_count: Math.min(Math.floor(i * 0.3), 12),
    });

    // frontendラベル
    snapshots.push({
      date: dateStr,
      project_id: projectId,
      milestone: null,
      label: "frontend",
      total_count: 6,
      closed_count: Math.min(Math.floor(i * 0.15), 6),
    });
  }

  return snapshots;
}
