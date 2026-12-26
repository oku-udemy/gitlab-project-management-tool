/**
 * 設定ファイル読み込みモジュール
 *
 * config.yaml をパースして AppConfig 型で返す。
 * サーバサイドのみで使用する。
 */
import fs from "fs";
import path from "path";
import * as yaml from "js-yaml";
import { AppConfig } from "@/types";

let cachedConfig: AppConfig | null = null;

/** config.yaml を読み込んで返す（キャッシュあり） */
export function getConfig(): AppConfig {
  if (cachedConfig) return cachedConfig;

  const configPath = path.join(process.cwd(), "config.yaml");
  const fileContents = fs.readFileSync(configPath, "utf8");
  cachedConfig = yaml.load(fileContents) as AppConfig;
  return cachedConfig;
}

/** 設定キャッシュをクリアする（テスト用） */
export function clearConfigCache(): void {
  cachedConfig = null;
}
