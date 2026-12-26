/**
 * 競合ダイアログ
 *
 * 編集保存時にGitLab側で更新があった場合に表示するダイアログ。
 * 設計書7.1の編集フロー step 4 に基づく。
 */
"use client";

interface ConflictDialogProps {
  onReplaceWithLatest: () => void;
  onForceOverwrite: () => void;
  onCancel: () => void;
}

export default function ConflictDialog({
  onReplaceWithLatest,
  onForceOverwrite,
  onCancel,
}: ConflictDialogProps) {
  return (
    <div className="dialog-overlay">
      <div className="dialog-content">
        <h3 style={{ margin: "0 0 8px", fontSize: 16, fontWeight: 600, color: "#d97706" }}>
          競合が検出されました
        </h3>
        <p style={{ margin: "0 0 20px", fontSize: 14, lineHeight: 1.6, color: "#475569" }}>
          GitLab側で更新がありました。どのように対処しますか？
        </p>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button className="btn btn-secondary" onClick={onCancel}>
            キャンセル
          </button>
          <button className="btn btn-primary" onClick={onReplaceWithLatest}>
            最新データで置き換え
          </button>
          <button
            className="btn"
            style={{ background: "#d97706", color: "white" }}
            onClick={onForceOverwrite}
          >
            自分の変更で上書き
          </button>
        </div>
      </div>
    </div>
  );
}
