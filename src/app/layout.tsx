import type { Metadata } from "next";
import "./globals.css";
import Sidebar from "@/components/Sidebar";

export const metadata: Metadata = {
  title: "GitLab PJ管理システム",
  description: "GitLabのIssue/Taskの進捗・稼働管理システム",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja">
      <body style={{ display: "flex", margin: 0, minHeight: "100vh" }}>
        <Sidebar />
        <main style={{ flex: 1, padding: "24px 32px", overflowX: "auto" }}>
          {children}
        </main>
      </body>
    </html>
  );
}
