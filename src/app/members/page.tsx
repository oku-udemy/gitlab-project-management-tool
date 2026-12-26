/**
 * メンバー管理画面
 *
 * メンバーの一覧表示、追加、編集、有効/無効切替、削除を行う。
 * 標準稼働時間（任意）を設定可能。
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import ErrorDialog from "@/components/ErrorDialog";
import { Member } from "@/types";

/** 編集中のメンバー情報 */
interface MemberForm {
  gitlab_user_id: string;
  name: string;
  username: string;
  default_hours_per_day: string;
}

const EMPTY_FORM: MemberForm = {
  gitlab_user_id: "",
  name: "",
  username: "",
  default_hours_per_day: "",
};

export default function MembersPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 追加フォーム
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState<MemberForm>(EMPTY_FORM);
  const [addLoading, setAddLoading] = useState(false);

  // 編集中のメンバーID
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<MemberForm>(EMPTY_FORM);
  const [editLoading, setEditLoading] = useState(false);

  // 削除確認
  const [deleteTarget, setDeleteTarget] = useState<Member | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchMembers = useCallback(async () => {
    try {
      const res = await fetch("/api/members");
      const data = await res.json();
      setMembers(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/init", { method: "POST" }).then(() => fetchMembers());
  }, [fetchMembers]);

  const handleAdd = async () => {
    if (!addForm.gitlab_user_id || !addForm.name || !addForm.username) {
      setError("GitLab User ID、名前、ユーザー名は必須です");
      return;
    }
    setAddLoading(true);
    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gitlab_user_id: Number(addForm.gitlab_user_id),
          name: addForm.name,
          username: addForm.username,
          default_hours_per_day: addForm.default_hours_per_day
            ? Number(addForm.default_hours_per_day)
            : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "追加に失敗しました");
        return;
      }
      setAddForm(EMPTY_FORM);
      setShowAddForm(false);
      await fetchMembers();
    } catch (e) {
      setError(String(e));
    } finally {
      setAddLoading(false);
    }
  };

  const startEdit = (m: Member) => {
    setEditingId(m.id);
    setEditForm({
      gitlab_user_id: String(m.gitlab_user_id),
      name: m.name,
      username: m.username,
      default_hours_per_day: m.default_hours_per_day != null ? String(m.default_hours_per_day) : "",
    });
  };

  const handleEdit = async (m: Member) => {
    setEditLoading(true);
    try {
      const res = await fetch("/api/members", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: m.id,
          name: editForm.name,
          username: editForm.username,
          default_hours_per_day: editForm.default_hours_per_day
            ? Number(editForm.default_hours_per_day)
            : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "更新に失敗しました");
        return;
      }
      setEditingId(null);
      await fetchMembers();
    } catch (e) {
      setError(String(e));
    } finally {
      setEditLoading(false);
    }
  };

  const toggleActive = async (m: Member) => {
    try {
      const res = await fetch("/api/members", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: m.id, is_active: m.is_active ? 0 : 1 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "更新に失敗しました");
        return;
      }
      await fetchMembers();
    } catch (e) {
      setError(String(e));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const res = await fetch("/api/members", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleteTarget.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "削除に失敗しました");
        return;
      }
      setDeleteTarget(null);
      await fetchMembers();
    } catch (e) {
      setError(String(e));
    } finally {
      setDeleteLoading(false);
    }
  };

  const activeCount = members.filter((m) => m.is_active).length;
  const inactiveCount = members.length - activeCount;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22 }}>メンバー管理</h2>
          <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: 13 }}>
            有効: {activeCount}名 / 無効: {inactiveCount}名 / 合計: {members.length}名
          </p>
        </div>
        <button
          onClick={() => { setShowAddForm(!showAddForm); setAddForm(EMPTY_FORM); }}
          style={{
            padding: "8px 16px",
            background: "#2563eb",
            color: "white",
            border: "none",
            borderRadius: 6,
            cursor: "pointer",
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          ＋ メンバー追加
        </button>
      </div>

      {/* 追加フォーム */}
      {showAddForm && (
        <div style={{
          background: "#f0f9ff",
          border: "1px solid #bae6fd",
          borderRadius: 8,
          padding: 16,
          marginBottom: 16,
        }}>
          <h3 style={{ margin: "0 0 12px", fontSize: 15 }}>新規メンバー追加</h3>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
            <label style={{ fontSize: 13 }}>
              GitLab User ID <span style={{ color: "#ef4444" }}>*</span>
              <input
                type="number"
                value={addForm.gitlab_user_id}
                onChange={(e) => setAddForm({ ...addForm, gitlab_user_id: e.target.value })}
                style={inputStyle}
                placeholder="例: 20"
              />
            </label>
            <label style={{ fontSize: 13 }}>
              名前 <span style={{ color: "#ef4444" }}>*</span>
              <input
                type="text"
                value={addForm.name}
                onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                style={inputStyle}
                placeholder="例: 山本太郎"
              />
            </label>
            <label style={{ fontSize: 13 }}>
              ユーザー名 <span style={{ color: "#ef4444" }}>*</span>
              <input
                type="text"
                value={addForm.username}
                onChange={(e) => setAddForm({ ...addForm, username: e.target.value })}
                style={inputStyle}
                placeholder="例: yamamoto"
              />
            </label>
            <label style={{ fontSize: 13 }}>
              標準稼働(h/日)
              <input
                type="number"
                step="0.5"
                min="0"
                max="24"
                value={addForm.default_hours_per_day}
                onChange={(e) => setAddForm({ ...addForm, default_hours_per_day: e.target.value })}
                style={inputStyle}
                placeholder="任意"
              />
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={handleAdd} disabled={addLoading} style={btnPrimary}>
                {addLoading ? "追加中..." : "追加"}
              </button>
              <button onClick={() => setShowAddForm(false)} style={btnSecondary}>
                キャンセル
              </button>
            </div>
          </div>
        </div>
      )}

      {/* メンバー一覧テーブル */}
      {loading ? (
        <p>読み込み中...</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "2px solid #e2e8f0" }}>
              <th style={thStyle}>状態</th>
              <th style={thStyle}>GitLab ID</th>
              <th style={thStyle}>名前</th>
              <th style={thStyle}>ユーザー名</th>
              <th style={thStyle}>標準稼働(h/日)</th>
              <th style={{ ...thStyle, width: 200 }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr
                key={m.id}
                style={{
                  borderBottom: "1px solid #e2e8f0",
                  background: m.is_active ? "white" : "#f1f5f9",
                  opacity: m.is_active ? 1 : 0.6,
                }}
              >
                {editingId === m.id ? (
                  // 編集モード
                  <>
                    <td style={tdStyle}>
                      <StatusBadge active={m.is_active} />
                    </td>
                    <td style={tdStyle}>{m.gitlab_user_id}</td>
                    <td style={tdStyle}>
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        style={inlineInputStyle}
                      />
                    </td>
                    <td style={tdStyle}>
                      <input
                        type="text"
                        value={editForm.username}
                        onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                        style={inlineInputStyle}
                      />
                    </td>
                    <td style={tdStyle}>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="24"
                        value={editForm.default_hours_per_day}
                        onChange={(e) => setEditForm({ ...editForm, default_hours_per_day: e.target.value })}
                        style={{ ...inlineInputStyle, width: 80 }}
                      />
                    </td>
                    <td style={tdStyle}>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button onClick={() => handleEdit(m)} disabled={editLoading} style={btnSmallPrimary}>
                          {editLoading ? "保存中..." : "保存"}
                        </button>
                        <button onClick={() => setEditingId(null)} style={btnSmallSecondary}>
                          取消
                        </button>
                      </div>
                    </td>
                  </>
                ) : (
                  // 表示モード
                  <>
                    <td style={tdStyle}>
                      <StatusBadge active={m.is_active} />
                    </td>
                    <td style={{ ...tdStyle, fontFamily: "monospace" }}>{m.gitlab_user_id}</td>
                    <td style={tdStyle}>{m.name}</td>
                    <td style={{ ...tdStyle, fontFamily: "monospace", color: "#64748b" }}>
                      @{m.username}
                    </td>
                    <td style={tdStyle}>
                      {m.default_hours_per_day != null ? `${m.default_hours_per_day} h` : "—"}
                    </td>
                    <td style={tdStyle}>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button onClick={() => startEdit(m)} style={btnSmallSecondary}>
                          編集
                        </button>
                        <button onClick={() => toggleActive(m)} style={btnSmallSecondary}>
                          {m.is_active ? "無効化" : "有効化"}
                        </button>
                        <button
                          onClick={() => setDeleteTarget(m)}
                          style={{ ...btnSmallSecondary, color: "#ef4444", borderColor: "#fecaca" }}
                        >
                          削除
                        </button>
                      </div>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* 削除確認ダイアログ */}
      {deleteTarget && (
        <div style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.4)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1000,
        }}>
          <div style={{
            background: "white",
            borderRadius: 8,
            padding: 24,
            maxWidth: 400,
            boxShadow: "0 4px 24px rgba(0,0,0,0.15)",
          }}>
            <h3 style={{ margin: "0 0 12px", color: "#ef4444" }}>メンバー削除の確認</h3>
            <p style={{ margin: "0 0 8px" }}>
              <strong>{deleteTarget.name}</strong> (@{deleteTarget.username}) を削除しますか？
            </p>
            <p style={{ margin: "0 0 16px", fontSize: 13, color: "#64748b" }}>
              関連する稼働可能時間データも削除されます。この操作は取り消せません。
              <br />
              履歴を残したい場合は「無効化」をお勧めします。
            </p>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button onClick={() => setDeleteTarget(null)} style={btnSecondary}>
                キャンセル
              </button>
              <button
                onClick={handleDelete}
                disabled={deleteLoading}
                style={{ ...btnPrimary, background: "#ef4444" }}
              >
                {deleteLoading ? "削除中..." : "削除する"}
              </button>
            </div>
          </div>
        </div>
      )}

      {error && <ErrorDialog message={error} onClose={() => setError(null)} />}
    </div>
  );
}

function StatusBadge({ active }: { active: number }) {
  return (
    <span
      style={{
        display: "inline-block",
        padding: "2px 8px",
        borderRadius: 10,
        fontSize: 12,
        fontWeight: 600,
        background: active ? "#dcfce7" : "#f1f5f9",
        color: active ? "#16a34a" : "#94a3b8",
      }}
    >
      {active ? "有効" : "無効"}
    </span>
  );
}

// --- Styles ---

const inputStyle: React.CSSProperties = {
  display: "block",
  marginTop: 4,
  padding: "6px 10px",
  border: "1px solid #d1d5db",
  borderRadius: 4,
  fontSize: 14,
  width: 160,
};

const inlineInputStyle: React.CSSProperties = {
  padding: "4px 8px",
  border: "1px solid #d1d5db",
  borderRadius: 4,
  fontSize: 14,
  width: "100%",
};

const thStyle: React.CSSProperties = {
  textAlign: "left",
  padding: "10px 12px",
  fontSize: 13,
  fontWeight: 600,
  color: "#64748b",
};

const tdStyle: React.CSSProperties = {
  padding: "10px 12px",
  fontSize: 14,
};

const btnPrimary: React.CSSProperties = {
  padding: "6px 14px",
  background: "#2563eb",
  color: "white",
  border: "none",
  borderRadius: 4,
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 600,
};

const btnSecondary: React.CSSProperties = {
  padding: "6px 14px",
  background: "white",
  color: "#374151",
  border: "1px solid #d1d5db",
  borderRadius: 4,
  cursor: "pointer",
  fontSize: 13,
};

const btnSmallPrimary: React.CSSProperties = {
  padding: "4px 10px",
  background: "#2563eb",
  color: "white",
  border: "none",
  borderRadius: 4,
  cursor: "pointer",
  fontSize: 12,
  fontWeight: 600,
};

const btnSmallSecondary: React.CSSProperties = {
  padding: "4px 10px",
  background: "white",
  color: "#374151",
  border: "1px solid #d1d5db",
  borderRadius: 4,
  cursor: "pointer",
  fontSize: 12,
};
