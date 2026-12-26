# GitLab API 呼び出し一覧

本アプリケーションからGitLab APIを呼び出す全ケースをまとめる。

## 凡例

- **種別**: 照会(GET) / 更新(PUT) / 作成(POST)
- **対象API**: 実環境で使用するGitLab REST API（またはGraphQL）
- **呼び出し回数**: 1回のユーザー操作あたりのAPI呼び出し回数

---

## 1. 照会（GET系）

### 1-1. 一括同期（差分）

| 項目 | 内容 |
|---|---|
| ユーザー操作 | 「差分同期」ボタン押下 |
| トリガー | `POST /api/sync` (type=all, full=false) |
| 呼び出し元 | `sync.ts` → `syncAll(false)` |
| GitLab API | `GET /projects/:id/issues?issue_type=issue&updated_after=:synced_at` |
|  | `GET /projects/:id/issues?issue_type=task&updated_after=:synced_at` |
|  | GraphQL: Task→親Issue の親子マップ取得 |
| 回数 | **3回**（並列実行） |
| 備考 | 前回同期以降に更新されたものだけ取得。初回はsynced_atなしで全量にフォールバック |

### 1-2. 一括同期（全量）

| 項目 | 内容 |
|---|---|
| ユーザー操作 | 「全量同期」ボタン押下 |
| トリガー | `POST /api/sync` (type=all, full=true) |
| 呼び出し元 | `sync.ts` → `syncAll(true)` |
| GitLab API | `GET /projects/:id/issues?issue_type=issue&scope=all&per_page=100` |
|  | `GET /projects/:id/issues?issue_type=task&scope=all&per_page=100` |
|  | GraphQL: 親子マップ全件 |
| 回数 | **3回**（並列実行）※ ページネーションがある場合はper_page分繰り返し |
| 備考 | 削除検知あり（GitLab側で削除済みのものをDBからも削除） |

### 1-3. 個別Issue同期

| 項目 | 内容 |
|---|---|
| ユーザー操作 | Issue行の🔄ボタン押下 |
| トリガー | `POST /api/sync` (type=issue, iid=:iid) |
| 呼び出し元 | `sync.ts` → `syncIssue()` |
| GitLab API | `GET /projects/:id/issues/:iid` (Issue 1件) |
|  | `GET /projects/:id/issues/:child_iid` × 配下Task件数分 |
| 回数 | **1 + N回**（N = 配下Task数、DBキャッシュから特定） |
| 備考 | parentMap全件取得は廃止済み。配下TaskのIIDはDBキャッシュから取得 |

### 1-4. 個別Task同期

| 項目 | 内容 |
|---|---|
| ユーザー操作 | （現在UIから直接呼ぶ導線なし。APIとしては存在） |
| トリガー | `POST /api/sync` (type=task, iid=:iid) |
| 呼び出し元 | `sync.ts` → `syncTask()` |
| GitLab API | `GET /projects/:id/issues/:iid` (Task 1件) |
| 回数 | **1回** |
| 備考 | 親IssueのDB idはDBキャッシュから取得（parentMap呼び出し廃止済み） |

### 1-5. マイルストーン一覧取得

| 項目 | 内容 |
|---|---|
| ユーザー操作 | Issue/Task一覧ページの初期表示時 |
| トリガー | `GET /api/milestones` |
| 呼び出し元 | `gitlab-client.ts` → `fetchMilestones()` |
| GitLab API | `GET /projects/:id/milestones` |
| 回数 | **1回** |

### 1-6. ラベル一覧取得

| 項目 | 内容 |
|---|---|
| ユーザー操作 | Issue/Task一覧ページの初期表示時 |
| トリガー | `GET /api/labels` |
| 呼び出し元 | `gitlab-client.ts` → `fetchLabels()` |
| GitLab API | `GET /projects/:id/labels` |
| 回数 | **1回** |

---

## 2. 更新（PUT系）

### 2-1. Issue更新

| 項目 | 内容 |
|---|---|
| ユーザー操作 | Issue行のインライン編集 → 保存ボタン |
| トリガー | `PUT /api/issues` |
| 呼び出し元 | `issues/route.ts` → `updateGitLabIssue()` |
| GitLab API | `GET /projects/:id/issues/:iid` (競合検出用、expected_updated_at送信時のみ) |
|  | `PUT /projects/:id/issues/:iid` (更新実行) |
| 回数 | **1〜2回** |
| 備考 | 競合検出で不一致(409)の場合、PUTは実行されない。強制上書き時はexpected_updated_at省略で1回 |

### 2-2. Task更新

| 項目 | 内容 |
|---|---|
| ユーザー操作 | Task行のインライン編集 → 保存ボタン |
| トリガー | `PUT /api/tasks` |
| 呼び出し元 | `tasks/route.ts` → `updateGitLabIssue()` |
| GitLab API | `GET /projects/:id/issues/:iid` (競合検出 + 見積/実績変更時のdescription取得。キャッシュして1回) |
|  | `PUT /projects/:id/issues/:iid` (更新実行) |
| 回数 | **1〜2回** |
| 備考 | 競合検出とdescription取得で同じfetchTaskを共有（2重呼び出し廃止済み） |

---

## 3. 作成（POST系）

### 3-1. Task新規作成

| 項目 | 内容 |
|---|---|
| ユーザー操作 | Issue行の「+Task」ボタン → フォーム入力 → 作成 |
| トリガー | `POST /api/tasks` |
| 呼び出し元 | `tasks/route.ts` → `createGitLabTask()` |
| GitLab API | `POST /projects/:id/issues` (Task作成) |
|  | ※ 親Issueとのリンク設定が別途必要（実環境） |
| 回数 | **1〜2回** |
| 備考 | ラベルは親Issueから継承 |

---

## 4. 呼び出しなし（DBキャッシュのみ）

以下のAPIエンドポイントはGitLab APIを呼ばず、SQLiteキャッシュからのみ応答する。

| エンドポイント | 用途 |
|---|---|
| `GET /api/issues` | Issue/Task一覧表示（フィルタ・ページネーション付き） |
| `GET /api/reports/workload` | メンバー別稼働状況 |
| `GET /api/reports/workload/tasks` | メンバー稼働ドリルダウンTask一覧 |
| `GET /api/reports/kanban` | カンバンボード |
| `GET /api/reports/burndown` | バーンダウンチャート |
| `GET /api/available-hours` | 稼働可能時間一覧 |
| `PUT /api/available-hours` | 稼働可能時間の更新（DB直接） |
| `GET /api/config` | 設定情報（config.yamlから） |
| `POST /api/init` | DB初期化（2回目以降スキップ） |
| `POST /api/snapshots/record` | 日次スナップショット記録（DB直接） |

---

## 5. まとめ: 操作別のAPI呼び出し回数

| ユーザー操作 | GitLab API回数 | 備考 |
|---|---|---|
| ページ表示 | **0回** | DBキャッシュから応答 |
| 差分同期 | **3回** | 並列（Issues + Tasks + ParentMap） |
| 全量同期 | **3回+** | ページネーション含む |
| Issue個別同期 | **1+N回** | N=配下Task数 |
| Task個別同期 | **1回** | |
| Issue保存 | **1〜2回** | 競合検出ありなら+1 |
| Task保存 | **1〜2回** | 競合検出+見積変更でも最大2回 |
| Task新規作成 | **1〜2回** | |
| MS/ラベル取得 | **各1回** | ページ初期表示時 |
