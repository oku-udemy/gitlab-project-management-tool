/**
 * GitLab APIスタブデータ（大規模版）
 *
 * 開発者10名、Issue100件、Task500件のダミーデータを生成する。
 * 5名（id:10-14）は全タスクに見積を記載、うち約半数に実績あり。
 * 残り5名（id:15-19）は見積なし。
 */
import { GitLabIssue, GitLabMilestone, GitLabLabel, GitLabUser } from "@/types";

// ---------------------------------------------------------------------------
// 再現性のある擬似乱数生成器
// ---------------------------------------------------------------------------
class SeededRandom {
  private seed: number;
  constructor(seed: number) {
    this.seed = seed;
  }
  next(): number {
    this.seed = (this.seed * 1664525 + 1013904223) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }
  /** min以上max未満の整数 */
  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min)) + min;
  }
  /** 配列からランダム選択 */
  pick<T>(arr: T[]): T {
    return arr[this.int(0, arr.length)];
  }
  /** 配列からN個選択（重複なし） */
  pickN<T>(arr: T[], n: number): T[] {
    const shuffled = [...arr].sort(() => this.next() - 0.5);
    return shuffled.slice(0, Math.min(n, arr.length));
  }
}

// ---------------------------------------------------------------------------
// マイルストーン
// ---------------------------------------------------------------------------
export const STUB_MILESTONES: GitLabMilestone[] = [
  { id: 1, iid: 1, title: "v1.0", state: "active", due_date: "2027-03-31", start_date: "2027-01-01" },
  { id: 2, iid: 2, title: "v1.1", state: "active", due_date: "2027-06-30", start_date: "2027-04-01" },
  { id: 3, iid: 3, title: "v2.0", state: "active", due_date: "2027-12-31", start_date: "2027-07-01" },
];

// ---------------------------------------------------------------------------
// ラベル（カテゴリ + カンバンステータス）
// ---------------------------------------------------------------------------
export const STUB_LABELS: GitLabLabel[] = [
  { id: 100, name: "backend", color: "#428BCA", description: "バックエンド関連" },
  { id: 101, name: "frontend", color: "#44AD8E", description: "フロントエンド関連" },
  { id: 102, name: "infra", color: "#E24329", description: "インフラ関連" },
  { id: 103, name: "To Do", color: "#F0AD4E", description: "着手前" },
  { id: 104, name: "In Progress", color: "#5BC0DE", description: "進行中" },
  { id: 105, name: "In Review", color: "#9B59B6", description: "レビュー中" },
  { id: 106, name: "docs", color: "#34495E", description: "ドキュメント関連" },
  { id: 107, name: "testing", color: "#27AE60", description: "テスト関連" },
  { id: 108, name: "design", color: "#E67E22", description: "デザイン・UI/UX" },
];

// ---------------------------------------------------------------------------
// メンバー（10名）
// ---------------------------------------------------------------------------
export const STUB_MEMBERS: GitLabUser[] = [
  { id: 10, name: "田中太郎", username: "tanaka" },
  { id: 11, name: "山田花子", username: "yamada" },
  { id: 12, name: "佐藤一郎", username: "sato" },
  { id: 13, name: "鈴木次郎", username: "suzuki" },
  { id: 14, name: "高橋美咲", username: "takahashi" },
  { id: 15, name: "伊藤健太", username: "ito" },
  { id: 16, name: "渡辺麻衣", username: "watanabe" },
  { id: 17, name: "中村大輔", username: "nakamura" },
  { id: 18, name: "小林和也", username: "kobayashi" },
  { id: 19, name: "加藤彩香", username: "kato" },
];

// 見積を入力するメンバー（id:10-14）
const DILIGENT_MEMBER_IDS = new Set([10, 11, 12, 13, 14]);

// ---------------------------------------------------------------------------
// カテゴリラベル一覧（カンバン用ラベルを除く）
// ---------------------------------------------------------------------------
const CATEGORY_LABELS = ["backend", "frontend", "infra", "docs", "testing", "design"];
const KANBAN_LABELS = ["To Do", "In Progress", "In Review"];

// ---------------------------------------------------------------------------
// Issue題材定義（カテゴリ別に合計100件分）
// ---------------------------------------------------------------------------
const ISSUE_TEMPLATES: { title: string; labels: string[]; description: string }[] = [
  // 認証・認可 (10)
  { title: "ログイン機能の実装", labels: ["backend"], description: "JWT認証によるログイン機能。" },
  { title: "OAuth2連携", labels: ["backend"], description: "Google/GitHub OAuthプロバイダ連携。" },
  { title: "権限管理システム", labels: ["backend"], description: "ロールベースのアクセス制御。" },
  { title: "パスワードリセット機能", labels: ["backend", "frontend"], description: "メール経由のパスワードリセット。" },
  { title: "二要素認証", labels: ["backend"], description: "TOTP方式の2FA対応。" },
  { title: "セッション管理", labels: ["backend"], description: "Redis連携のセッション管理。" },
  { title: "SSO対応", labels: ["backend"], description: "SAML/OIDC連携によるSSO。" },
  { title: "ログイン画面デザイン", labels: ["frontend", "design"], description: "ログイン画面のUI設計。" },
  { title: "認証エラーハンドリング", labels: ["backend", "frontend"], description: "認証失敗時のUX改善。" },
  { title: "APIキー管理", labels: ["backend"], description: "外部API連携用のキー管理機能。" },
  // API開発 (12)
  { title: "REST APIエンドポイント設計", labels: ["backend", "docs"], description: "API仕様書の作成。" },
  { title: "ユーザーCRUD API", labels: ["backend"], description: "ユーザー管理API。" },
  { title: "プロジェクト管理API", labels: ["backend"], description: "プロジェクトCRUD。" },
  { title: "タスク管理API", labels: ["backend"], description: "タスクCRUDとバリデーション。" },
  { title: "コメントAPI", labels: ["backend"], description: "Issue/Taskへのコメント機能。" },
  { title: "ファイルアップロードAPI", labels: ["backend", "infra"], description: "S3連携のファイルアップロード。" },
  { title: "検索API", labels: ["backend"], description: "全文検索エンドポイント。" },
  { title: "通知API", labels: ["backend"], description: "通知送信・取得API。" },
  { title: "レポートAPI", labels: ["backend"], description: "集計・レポート生成API。" },
  { title: "Webhook管理API", labels: ["backend"], description: "Webhook登録・管理機能。" },
  { title: "API レート制限", labels: ["backend", "infra"], description: "APIリクエスト制限の実装。" },
  { title: "APIバージョニング", labels: ["backend"], description: "v1/v2 APIバージョン管理。" },
  // フロントエンド (15)
  { title: "フロントエンド基盤構築", labels: ["frontend"], description: "Next.jsプロジェクト構成。" },
  { title: "ダッシュボード画面", labels: ["frontend"], description: "メインダッシュボード実装。" },
  { title: "ユーザー管理画面", labels: ["frontend"], description: "ユーザー一覧・編集画面。" },
  { title: "プロジェクト一覧画面", labels: ["frontend"], description: "プロジェクト管理UI。" },
  { title: "タスクボード画面", labels: ["frontend"], description: "ドラッグ&ドロップ対応ボード。" },
  { title: "通知センター画面", labels: ["frontend", "design"], description: "リアルタイム通知UI。" },
  { title: "設定画面", labels: ["frontend"], description: "ユーザー設定・環境設定。" },
  { title: "レスポンシブデザイン対応", labels: ["frontend", "design"], description: "モバイル・タブレット対応。" },
  { title: "ダークモード対応", labels: ["frontend", "design"], description: "テーマ切替機能。" },
  { title: "フォーム共通コンポーネント", labels: ["frontend"], description: "バリデーション付きフォーム。" },
  { title: "テーブル共通コンポーネント", labels: ["frontend"], description: "ソート・フィルタ付きテーブル。" },
  { title: "モーダル・ダイアログ共通化", labels: ["frontend"], description: "確認ダイアログ等の共通化。" },
  { title: "グラフ表示コンポーネント", labels: ["frontend"], description: "Recharts統合。" },
  { title: "エラー画面・404ページ", labels: ["frontend"], description: "エラーハンドリングUI。" },
  { title: "国際化（i18n）対応", labels: ["frontend"], description: "日本語/英語切替。" },
  // データベース・ストレージ (8)
  { title: "DBスキーマ設計", labels: ["backend", "docs"], description: "ER図とマイグレーション計画。" },
  { title: "マイグレーション基盤構築", labels: ["backend"], description: "DB マイグレーションツール導入。" },
  { title: "全文検索インデックス構築", labels: ["backend"], description: "Elasticsearch連携。" },
  { title: "データバックアップ機能", labels: ["backend", "infra"], description: "自動バックアップ設定。" },
  { title: "キャッシュ戦略設計", labels: ["backend", "infra"], description: "Redis キャッシュ設計。" },
  { title: "データエクスポート機能", labels: ["backend"], description: "CSV/JSON エクスポート。" },
  { title: "データインポート機能", labels: ["backend"], description: "CSV一括インポート。" },
  { title: "DB パフォーマンスチューニング", labels: ["backend"], description: "クエリ最適化。" },
  // インフラ・DevOps (10)
  { title: "Docker化", labels: ["infra"], description: "マルチステージDockerビルド。" },
  { title: "CI/CDパイプライン構築", labels: ["infra"], description: "GitLab CI設定。" },
  { title: "ステージング環境構築", labels: ["infra"], description: "ステージングサーバ設定。" },
  { title: "本番環境構築", labels: ["infra"], description: "本番デプロイ設定。" },
  { title: "監視・アラート設定", labels: ["infra"], description: "Prometheus+Grafana。" },
  { title: "ログ収集基盤", labels: ["infra"], description: "ELKスタック構築。" },
  { title: "CDN設定", labels: ["infra"], description: "静的アセット配信設定。" },
  { title: "SSL証明書管理", labels: ["infra"], description: "Let's Encrypt自動更新。" },
  { title: "オートスケーリング設定", labels: ["infra"], description: "負荷に応じた自動スケーリング。" },
  { title: "災害対策（DR）計画", labels: ["infra", "docs"], description: "障害復旧手順の策定。" },
  // テスト・QA (8)
  { title: "単体テスト基盤構築", labels: ["testing"], description: "Jest設定とカバレッジ。" },
  { title: "E2Eテスト基盤構築", labels: ["testing"], description: "Playwright設定。" },
  { title: "APIテスト自動化", labels: ["testing", "backend"], description: "API統合テスト。" },
  { title: "パフォーマンステスト", labels: ["testing", "infra"], description: "負荷テスト実施。" },
  { title: "セキュリティテスト", labels: ["testing"], description: "脆弱性診断。" },
  { title: "回帰テスト自動化", labels: ["testing"], description: "CIでの自動回帰テスト。" },
  { title: "テストデータ管理", labels: ["testing"], description: "テスト用シードデータ。" },
  { title: "クロスブラウザテスト", labels: ["testing", "frontend"], description: "主要ブラウザ対応確認。" },
  // ドキュメント (7)
  { title: "API仕様書作成", labels: ["docs"], description: "OpenAPI/Swagger仕様書。" },
  { title: "開発者ガイド作成", labels: ["docs"], description: "ローカル開発環境セットアップ手順。" },
  { title: "ユーザーマニュアル作成", labels: ["docs"], description: "エンドユーザー向けマニュアル。" },
  { title: "運用手順書作成", labels: ["docs", "infra"], description: "運用チーム向け手順書。" },
  { title: "DB設計書作成", labels: ["docs", "backend"], description: "テーブル定義書。" },
  { title: "リリースノート作成", labels: ["docs"], description: "リリースノートテンプレート。" },
  { title: "アーキテクチャ文書", labels: ["docs"], description: "システム全体のアーキテクチャ図。" },
  // パフォーマンス (8)
  { title: "フロントエンドバンドル最適化", labels: ["frontend"], description: "バンドルサイズ削減。" },
  { title: "画像最適化パイプライン", labels: ["frontend", "infra"], description: "WebP変換・リサイズ。" },
  { title: "サーバサイドレンダリング最適化", labels: ["frontend", "backend"], description: "SSR/ISRチューニング。" },
  { title: "API レスポンスタイム改善", labels: ["backend"], description: "N+1クエリの解消。" },
  { title: "WebSocket基盤構築", labels: ["backend"], description: "リアルタイム通信。" },
  { title: "バッチ処理基盤", labels: ["backend"], description: "バックグラウンドジョブ。" },
  { title: "メモリ使用量最適化", labels: ["backend"], description: "メモリリーク調査と対策。" },
  { title: "データベース接続プール最適化", labels: ["backend", "infra"], description: "コネクション管理。" },
  // セキュリティ (7)
  { title: "CSRFトークン実装", labels: ["backend"], description: "CSRF対策。" },
  { title: "XSS対策強化", labels: ["frontend", "backend"], description: "サニタイズ処理。" },
  { title: "SQLインジェクション対策監査", labels: ["backend"], description: "SQL安全性確認。" },
  { title: "依存パッケージ脆弱性チェック", labels: ["infra"], description: "npm audit / Snyk統合。" },
  { title: "セキュリティヘッダ設定", labels: ["infra"], description: "CSP等のヘッダ設定。" },
  { title: "データ暗号化対応", labels: ["backend"], description: "保存データの暗号化。" },
  { title: "監査ログ機能", labels: ["backend"], description: "操作ログの記録。" },
  // 通知・連携 (8)
  { title: "メール通知機能", labels: ["backend"], description: "SMTP経由のメール送信。" },
  { title: "Slack連携", labels: ["backend"], description: "Slack Webhook通知。" },
  { title: "Teams連携", labels: ["backend"], description: "Microsoft Teams通知。" },
  { title: "カレンダー連携", labels: ["backend"], description: "Google Calendar API連携。" },
  { title: "外部サービス連携基盤", labels: ["backend"], description: "汎用連携フレームワーク。" },
  { title: "プッシュ通知機能", labels: ["backend", "frontend"], description: "ブラウザプッシュ通知。" },
  { title: "RSS/Atomフィード", labels: ["backend"], description: "更新情報フィード。" },
  { title: "Zapier連携", labels: ["backend"], description: "Zapierトリガー/アクション。" },
  // デザイン・UX (7)
  { title: "デザインシステム構築", labels: ["design", "frontend"], description: "共通デザイントークン。" },
  { title: "アイコンセット整備", labels: ["design"], description: "SVGアイコンライブラリ。" },
  { title: "カラーパレット策定", labels: ["design"], description: "ブランドカラー定義。" },
  { title: "ローディングUX改善", labels: ["design", "frontend"], description: "スケルトンスクリーン。" },
  { title: "アクセシビリティ対応", labels: ["design", "frontend"], description: "WCAG 2.1 AA準拠。" },
  { title: "マイクロインタラクション", labels: ["design", "frontend"], description: "アニメーション・トランジション。" },
  { title: "プロトタイプ作成", labels: ["design"], description: "Figma画面設計。" },
];

// ---------------------------------------------------------------------------
// タスク名テンプレート（Issueの種類に応じて5-6個のタスクを生成する素材）
// ---------------------------------------------------------------------------
const TASK_VERBS = [
  "設計", "実装", "テスト作成", "レビュー", "ドキュメント作成",
  "調査", "コードレビュー", "バグ修正", "リファクタリング", "デプロイ準備",
  "要件整理", "技術検証", "パフォーマンス計測", "動作確認", "統合テスト",
];

// ---------------------------------------------------------------------------
// データ生成
// ---------------------------------------------------------------------------
const rng = new SeededRandom(42);

/** Issueを100件生成する */
function buildIssues(): GitLabIssue[] {
  const issues: GitLabIssue[] = [];

  for (let i = 0; i < ISSUE_TEMPLATES.length; i++) {
    const tmpl = ISSUE_TEMPLATES[i];
    const iid = 10 + i;

    // マイルストーン割り当て: 0-39→v1.0, 40-74→v1.1, 75-99→v2.0
    const msIdx = i < 40 ? 0 : i < 75 ? 1 : 2;
    const ms = STUB_MILESTONES[msIdx];

    // 期限: マイルストーン期間内でランダム
    const msStart = new Date(ms.start_date!);
    const msEnd = new Date(ms.due_date!);
    const dueOffset = rng.int(14, Math.floor((msEnd.getTime() - msStart.getTime()) / 86400000));
    const dueDate = new Date(msStart.getTime() + dueOffset * 86400000);
    const dueDateStr = dueDate.toISOString().slice(0, 10);

    // ステータス: v1.0の一部はclosed
    const isClosed = msIdx === 0 && rng.next() < 0.3;

    // 担当者: 1-2名
    const numAssignees = rng.int(1, 3);
    const assignees = rng.pickN(STUB_MEMBERS, numAssignees);

    // カンバンラベル
    let kanbanLabel: string | null = null;
    if (!isClosed) {
      kanbanLabel = rng.pick(KANBAN_LABELS);
    }
    const allLabels = [...tmpl.labels, ...(kanbanLabel ? [kanbanLabel] : [])];

    // 更新日時
    const updatedDate = new Date(dueDate.getTime() - rng.int(1, 30) * 86400000);
    const updatedAt = updatedDate.toISOString();

    issues.push({
      iid,
      title: tmpl.title,
      state: isClosed ? "closed" : "opened",
      assignees,
      due_date: dueDateStr,
      milestone: ms,
      labels: allLabels,
      updated_at: updatedAt,
      description: tmpl.description,
      issue_type: "issue",
    });
  }

  return issues;
}

/** Task500件と親子マッピングを生成する */
function buildTasks(issues: GitLabIssue[]): {
  tasks: GitLabIssue[];
  parentMap: Record<number, number>;
} {
  const tasks: GitLabIssue[] = [];
  const parentMap: Record<number, number> = {};
  let taskIid = 1001;

  // 合計500タスクになるよう各Issueのタスク数を事前決定
  const taskCounts: number[] = [];
  let remaining = 500;
  for (let idx = 0; idx < issues.length; idx++) {
    if (idx === issues.length - 1) {
      taskCounts.push(remaining);
    } else {
      const avg = remaining / (issues.length - idx);
      const count = Math.max(3, Math.min(7, Math.round(avg + (rng.next() - 0.5) * 2)));
      taskCounts.push(count);
      remaining -= count;
    }
  }

  for (let issueIdx = 0; issueIdx < issues.length; issueIdx++) {
    const issue = issues[issueIdx];
    const numTasks = taskCounts[issueIdx];

    // Issueの担当者から選ぶか、全メンバーから選ぶ
    const issueAssigneeIds = issue.assignees.map((a) => a.id);

    for (let t = 0; t < numTasks; t++) {
      const iid = taskIid++;

      // タスク名: Issue題材 + 動詞
      const verb = TASK_VERBS[t % TASK_VERBS.length];
      const title = `${issue.title} - ${verb}`;

      // 担当者: 1名（Issueの担当者or全メンバーからランダム）
      let assignee: GitLabUser;
      if (issueAssigneeIds.length > 0 && rng.next() < 0.7) {
        const aid = rng.pick(issueAssigneeIds);
        assignee = STUB_MEMBERS.find((m) => m.id === aid)!;
      } else {
        assignee = rng.pick(STUB_MEMBERS);
      }

      // ステータス: 親Issueがclosedなら全タスクclosed、openなら70%open
      let state: "opened" | "closed" = "opened";
      if (issue.state === "closed") {
        state = "closed";
      } else {
        state = rng.next() < 0.3 ? "closed" : "opened";
      }

      // カテゴリラベル（親Issueから1つ）
      const catLabels = issue.labels.filter((l) => CATEGORY_LABELS.includes(l));
      const taskCatLabel = catLabels.length > 0 ? [rng.pick(catLabels)] : [];

      // カンバンラベル
      let taskKanban: string[] = [];
      if (state === "opened") {
        taskKanban = [rng.pick(KANBAN_LABELS)];
      }

      // 日程: Issueの期限から逆算
      const issueDue = new Date(issue.due_date!);
      const startOffset = rng.int(14, 60);
      const startDate = new Date(issueDue.getTime() - startOffset * 86400000);
      const taskDueOffset = rng.int(3, startOffset);
      const taskDue = new Date(issueDue.getTime() - (startOffset - taskDueOffset) * 86400000);

      // pm-meta: 見積もり/実績（diligentメンバーのみ記載）
      const isDiligent = DILIGENT_MEMBER_IDS.has(assignee.id);
      let description = `${title}の作業内容。`;
      if (isDiligent) {
        const estimate = rng.pick([2, 3, 4, 5, 6, 8, 10, 12, 16]);
        // 約50%に実績を記録
        const hasSpent = rng.next() < 0.5;
        const spent = hasSpent
          ? Math.round((estimate * (0.3 + rng.next() * 1.0)) * 10) / 10
          : null;
        description += `\n\n<!-- pm-meta: {"estimate_hours": ${estimate}, "spent_hours": ${spent === null ? "null" : spent}} -->`;
      }

      const updatedDate = new Date(taskDue.getTime() - rng.int(0, 14) * 86400000);

      tasks.push({
        iid,
        title,
        state,
        assignees: [assignee],
        due_date: taskDue.toISOString().slice(0, 10),
        start_date: startDate.toISOString().slice(0, 10),
        milestone: null,
        labels: [...taskCatLabel, ...taskKanban],
        updated_at: updatedDate.toISOString(),
        description,
        issue_type: "task",
      });

      parentMap[iid] = issue.iid;
    }
  }

  return { tasks, parentMap };
}

// ---------------------------------------------------------------------------
// エクスポート用データの構築
// ---------------------------------------------------------------------------
export const STUB_ISSUES: GitLabIssue[] = buildIssues();

const _taskResult = buildTasks(STUB_ISSUES);
export const STUB_TASKS: GitLabIssue[] = _taskResult.tasks;
export const STUB_PARENT_MAP: Record<number, number> = _taskResult.parentMap;

// ---------------------------------------------------------------------------
// スナップショット（過去60日分のダミーデータ）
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

  const totalItems = STUB_ISSUES.length + STUB_TASKS.length;
  const baseDate = new Date("2027-01-01");

  for (let i = 0; i < 60; i++) {
    const date = new Date(baseDate);
    date.setDate(date.getDate() + i);
    const dateStr = date.toISOString().slice(0, 10);

    // 全体の進捗（徐々にクローズ）
    const closedCount = Math.min(Math.floor(i * 3.5), totalItems);

    snapshots.push({
      date: dateStr,
      project_id: projectId,
      milestone: null,
      label: null,
      total_count: totalItems,
      closed_count: closedCount,
    });

    // マイルストーン別
    for (const ms of STUB_MILESTONES) {
      const msIssues = STUB_ISSUES.filter((is) => is.milestone?.title === ms.title);
      const msTasks = STUB_TASKS.filter((t) => {
        const parentIid = STUB_PARENT_MAP[t.iid];
        const parentIssue = STUB_ISSUES.find((is) => is.iid === parentIid);
        return parentIssue?.milestone?.title === ms.title;
      });
      const msTotal = msIssues.length + msTasks.length;
      const msClosedRate = ms.title === "v1.0" ? 0.06 : ms.title === "v1.1" ? 0.03 : 0.01;
      const msClosed = Math.min(Math.floor(i * msClosedRate * msTotal / 10), msTotal);

      snapshots.push({
        date: dateStr,
        project_id: projectId,
        milestone: ms.title,
        label: null,
        total_count: msTotal,
        closed_count: msClosed,
      });
    }

    // 主要カテゴリラベル別
    for (const label of ["backend", "frontend", "infra"]) {
      const labelIssues = STUB_ISSUES.filter((is) => is.labels.includes(label));
      const labelTasks = STUB_TASKS.filter((t) => t.labels.includes(label));
      const labelTotal = labelIssues.length + labelTasks.length;
      const labelClosed = Math.min(Math.floor(i * 1.2), labelTotal);

      snapshots.push({
        date: dateStr,
        project_id: projectId,
        milestone: null,
        label,
        total_count: labelTotal,
        closed_count: labelClosed,
      });
    }
  }

  return snapshots;
}

// ---------------------------------------------------------------------------
// 稼働可能時間のダミーデータ生成（2027年1月-3月の平日に8h）
// ---------------------------------------------------------------------------
export function generateStubAvailableHours(): {
  member_gitlab_user_id: number;
  date: string;
  hours: number;
}[] {
  const result: { member_gitlab_user_id: number; date: string; hours: number }[] = [];
  const startDate = new Date("2027-01-01");
  const endDate = new Date("2027-03-31");

  for (const member of STUB_MEMBERS) {
    const current = new Date(startDate);
    while (current <= endDate) {
      const dayOfWeek = current.getDay();
      // 平日のみ（土日を除く）
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        const hours = member.id <= 14 ? 8 : rng.pick([6, 7, 7, 8, 8, 8]);
        result.push({
          member_gitlab_user_id: member.id,
          date: current.toISOString().slice(0, 10),
          hours,
        });
      }
      current.setDate(current.getDate() + 1);
    }
  }

  return result;
}
