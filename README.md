# れつうらチェックリスト

れつの毎日のルーティーンをチェックして、うららさんと共有するためのシングルページアプリです。
家計簿アプリ（retsuura-budget）と同じ構成・見た目で作っています。

## URL

https://wada-retsu.github.io/retsuura-checklist/

（GitHub Pages を有効化したあとに開けます）

## 使い方

- 家計簿アプリと同じメールアドレス／パスワードでログインします（同じ Supabase プロジェクトのユーザーなので、新規登録は不要です。新規登録は無効のままです）
- 日付を ← 前日 / 翌日 → で切り替えて、その日の項目をタップしてチェックします
  - チェックした時刻（例：7:12）が自動で記録・表示されます
  - もう一度タップするとチェックが外れ、時刻も消えます
- 20項目は 朝（睡眠〜歯磨き）／日中（Duolingo〜昼の薬）／夜（夜の薬〜勉強）の3グループです
- 「漫画」は20項目とは別枠のチェックで、その日の進み具合（例：ネーム 3ページ）をテキストで残せます
- その日の自由メモも残せます
- 「履歴」タブで直近14日の達成数（x / 20）と漫画チェックの有無が見られます。タップするとその日に移動します
- 2人とも同じデータを見て、同じデータを編集できます（れつのルーティーンをうららさんに報告・共有する用途）

## 技術構成

- フロントエンド: `index.html` 1ファイル（vanilla JS、Supabase JS v2 を CDN から読み込み）
- バックエンド: Supabase（家計簿と同じプロジェクト `dylfcivhonwjtfpdeosb`）
  - URL: https://dylfcivhonwjtfpdeosb.supabase.co
  - フロントエンドには publishable key のみ埋め込み（Secret key は入れていません）
- ホスティング: GitHub Pages（このリポジトリ `wada-retsu/retsuura-checklist`）

## データモデル

`schema.sql` に作成用 SQL を同梱しています（Supabase SQL Editor で実行）。

- `daily_checks` — 日付×項目のチェック状態
  - `date` (date), `item_key` (text), `done` (boolean), `done_at` (timestamptz), `updated_by` (text)
  - 主キーは `(date, item_key)`、フロントエンドは toggle 時に upsert
  - 項目キー: sleep, radio, run, muscle, water, protein, breakfast, med_morning, skincare, teeth, duolingo, bowel, meditation, med_noon, med_night, bath, nightcare, dishes, diary, study の20項目 ＋ 別枠の manga
- `checklist_days` — 日単位のテキスト
  - `date` (date, PK), `manga_note` (text), `memo` (text), `updated_by` (text), `updated_at` (timestamptz)

RLS は有効化し、authenticated ユーザーに全操作を許可するポリシー1本と、両テーブルへの grant を設定します（詳細は `schema.sql`）。

## セットアップ（初回のみ、管理側の作業）

1. Supabase SQL Editor で `schema.sql` を実行する
2. このリポジトリの GitHub Pages を有効化する（main ブランチ / root）
3. Supabase の Auth URL Configuration に、このアプリの URL `https://wada-retsu.github.io/retsuura-checklist/` を Redirect URL として追加する（招待・パスワード再設定リンクの着地点のため）

## アイコンについて

家計簿アプリの apple-touch-icon はバイナリのため、このリポジトリには含めていません（アイコンなしでも動作します）。
