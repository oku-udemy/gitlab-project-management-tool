/**
 * エラーダイアログ
 *
 * GitLab APIエラー等を表示するモーダルダイアログ。
 * 設計書10章のエラーハンドリング仕様に基づく。
 */
"use client";

interface ErrorDialogProps {
  message: string;
  onClose: () => void;
}

export default function ErrorDialog({ message, onClose }: ErrorDialogProps) {
  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog-content" onClick={(e) => e.stopPropagation()}>
        <h3 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 600, color: "#dc2626" }}>
          エラー
        </h3>
        <p style={{ margin: "0 0 20px", fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
          {message}
        </p>
        <div style={{ textAlign: "right" }}>
          <button className="btn btn-secondary" onClick={onClose}>
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
