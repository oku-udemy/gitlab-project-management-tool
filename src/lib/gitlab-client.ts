/**
 * GitLab APIクライアント
 *
 * 開発時はスタブデータを返し、実環境では実際のGitLab APIを呼ぶ。
 * USE_STUB=true（デフォルト）でスタブモードで動作する。
 */
import { GitLabIssue, GitLabMilestone, GitLabLabel } from "@/types";
import {
  STUB_ISSUES,
  STUB_TASKS,
  STUB_MILESTONES,
  STUB_LABELS,
  STUB_PARENT_MAP,
} from "./gitlab-stub";

// スタブモードフラグ（実環境接続時にfalseにする）
const USE_STUB = true;

// ---------------------------------------------------------------------------
// Issue取得
// ---------------------------------------------------------------------------

/** Issue一覧を取得する（updatedAfter指定で差分取得） */
export async function fetchIssues(opts?: {
  updatedAfter?: string;
}): Promise<GitLabIssue[]> {
  if (USE_STUB) {
    if (opts?.updatedAfter) {
      const since = new Date(opts.updatedAfter).getTime();
      return STUB_ISSUES.filter((i) => new Date(i.updated_at).getTime() >= since);
    }
    return [...STUB_ISSUES];
  }
  // 実環境: GET /projects/:id/issues?issue_type=issue&scope=all&per_page=100
  //   差分: &updated_after=2027-01-01T00:00:00Z
  throw new Error("Real GitLab API not implemented");
}

/** 特定のIssueを取得する */
export async function fetchIssue(iid: number): Promise<GitLabIssue | null> {
  if (USE_STUB) return STUB_ISSUES.find((i) => i.iid === iid) ?? null;
  throw new Error("Real GitLab API not implemented");
}

// ---------------------------------------------------------------------------
// Task取得
// ---------------------------------------------------------------------------

/** Task一覧を取得する（updatedAfter指定で差分取得） */
export async function fetchTasks(opts?: {
  updatedAfter?: string;
}): Promise<GitLabIssue[]> {
  if (USE_STUB) {
    if (opts?.updatedAfter) {
      const since = new Date(opts.updatedAfter).getTime();
      return STUB_TASKS.filter((t) => new Date(t.updated_at).getTime() >= since);
    }
    return [...STUB_TASKS];
  }
  // 実環境: GET /projects/:id/issues?issue_type=task&scope=all&per_page=100
  //   差分: &updated_after=2027-01-01T00:00:00Z
  throw new Error("Real GitLab API not implemented");
}

/** 特定のTaskをiidで取得する */
export async function fetchTask(iid: number): Promise<GitLabIssue | null> {
  if (USE_STUB) return STUB_TASKS.find((t) => t.iid === iid) ?? null;
  // 実環境: GET /projects/:id/issues?issue_type=task&iids[]=:iid&scope=all
  throw new Error("Real GitLab API not implemented");
}

// ---------------------------------------------------------------------------
// 親子関係
// ---------------------------------------------------------------------------

/** Task iid → 親Issue iid のマッピングを取得する */
export async function fetchParentMap(): Promise<Record<number, number>> {
  if (USE_STUB) return { ...STUB_PARENT_MAP };
  // 実環境: GraphQLで取得
  throw new Error("Real GitLab API not implemented");
}

// ---------------------------------------------------------------------------
// Task作成
// ---------------------------------------------------------------------------

/** 新規TaskをGitLabに作成する */
export async function createTask(params: {
  title: string;
  parent_issue_iid: number;
  assignee_ids?: number[];
  labels?: string;
  description?: string;
  start_date?: string | null;
  due_date?: string | null;
}): Promise<GitLabIssue> {
  if (USE_STUB) {
    const { STUB_MEMBERS } = await import("./gitlab-stub");
    const parentIssue = STUB_ISSUES.find((i) => i.iid === params.parent_issue_iid);
    if (!parentIssue) throw new Error(`Parent Issue #${params.parent_issue_iid} not found`);

    // 新しいiidを採番（現在の最大値+1）
    const maxIid = STUB_TASKS.reduce((max, t) => Math.max(max, t.iid), 0);
    const newIid = maxIid + 1;

    const assignees = (params.assignee_ids ?? [])
      .map((id) => STUB_MEMBERS.find((m) => m.id === id))
      .filter((m): m is NonNullable<typeof m> => m != null);

    const labelsArr = params.labels ? params.labels.split(",") : [...parentIssue.labels];

    const now = new Date().toISOString();
    const newTask: GitLabIssue = {
      iid: newIid,
      title: params.title,
      state: "opened",
      assignees,
      due_date: params.due_date ?? null,
      start_date: params.start_date ?? null,
      milestone: null,
      labels: labelsArr,
      updated_at: now,
      description: params.description ?? `${params.title}の作業内容。`,
      issue_type: "task",
    };

    STUB_TASKS.push(newTask);
    STUB_PARENT_MAP[newIid] = params.parent_issue_iid;

    return { ...newTask };
  }
  // 実環境: POST /projects/:id/issues + リンク設定
  throw new Error("Real GitLab API not implemented");
}

// ---------------------------------------------------------------------------
// Issue/Task更新
// ---------------------------------------------------------------------------

/** Issue/Taskを更新する（GitLab APIにPUT） */
export async function updateIssue(
  iid: number,
  params: {
    title?: string;
    description?: string;
    state_event?: "close" | "reopen";
    assignee_ids?: number[];
    labels?: string;
    milestone_id?: number | null;
    due_date?: string | null;
    start_date?: string | null;
  }
): Promise<GitLabIssue> {
  if (USE_STUB) {
    // スタブモード: メモリ上のデータを更新して返す
    const allItems = [...STUB_ISSUES, ...STUB_TASKS];
    const item = allItems.find((i) => i.iid === iid);
    if (!item) throw new Error(`Issue/Task #${iid} not found`);

    if (params.title !== undefined) item.title = params.title;
    if (params.state_event === "close") item.state = "closed";
    if (params.state_event === "reopen") item.state = "opened";
    if (params.due_date !== undefined) item.due_date = params.due_date;
    if (params.start_date !== undefined) item.start_date = params.start_date;
    if (params.description !== undefined) item.description = params.description;
    if (params.labels !== undefined) item.labels = params.labels.split(",");
    if (params.assignee_ids !== undefined) {
      const { STUB_MEMBERS } = await import("./gitlab-stub");
      item.assignees = params.assignee_ids
        .map((id) => STUB_MEMBERS.find((m) => m.id === id))
        .filter((m): m is NonNullable<typeof m> => m != null);
    }

    item.updated_at = new Date().toISOString();
    return { ...item };
  }
  // 実環境: PUT /projects/:id/issues/:iid
  throw new Error("Real GitLab API not implemented");
}

// ---------------------------------------------------------------------------
// マイルストーン・ラベル
// ---------------------------------------------------------------------------

/** マイルストーン一覧を取得する */
export async function fetchMilestones(): Promise<GitLabMilestone[]> {
  if (USE_STUB) return [...STUB_MILESTONES];
  throw new Error("Real GitLab API not implemented");
}

/** ラベル一覧を取得する */
export async function fetchLabels(): Promise<GitLabLabel[]> {
  if (USE_STUB) return [...STUB_LABELS];
  throw new Error("Real GitLab API not implemented");
}

// ---------------------------------------------------------------------------
// description埋め込みメタデータのパース・更新
// ---------------------------------------------------------------------------

/** descriptionからpm-metaを抽出する */
export function parsePmMeta(description: string | null): {
  estimate_hours: number | null;
  spent_hours: number | null;
} {
  if (!description) return { estimate_hours: null, spent_hours: null };

  const match = description.match(
    /<!-- pm-meta: ({.*?}) -->/
  );
  if (!match) return { estimate_hours: null, spent_hours: null };

  try {
    const meta = JSON.parse(match[1]);
    return {
      estimate_hours: meta.estimate_hours ?? null,
      spent_hours: meta.spent_hours ?? null,
    };
  } catch {
    return { estimate_hours: null, spent_hours: null };
  }
}

/** descriptionにpm-metaを埋め込む（既存があれば置換） */
export function updatePmMeta(
  description: string | null,
  meta: { estimate_hours: number | null; spent_hours: number | null }
): string {
  const metaStr = `<!-- pm-meta: ${JSON.stringify(meta)} -->`;
  const base = description ?? "";

  // 既存のpm-metaがあれば置換
  if (base.match(/<!-- pm-meta: ({.*?}) -->/)) {
    return base.replace(/<!-- pm-meta: ({.*?}) -->/, metaStr);
  }

  // なければ末尾に追加
  return base.trimEnd() + "\n\n" + metaStr;
}
