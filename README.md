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
- 2026-12-27以降は17項目（前日までは16項目）。 朝（睡眠〜歯磨き）／日中（Duolingo〜昼の薬）／夜（夜の薬〜クロッキー）の3グループです
- 「漫画」は17項目とは別枠のチェックで、その日の進み具合（例：ネーム 3ページ）をテキストで残せます
- その日の自由メモも残せます
- 「履歴」タブで直近14日の達成数（x / 16）と漫画チェックの有無が見られます。タップするとその日に移動します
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
  - 項目キー: sleep, radio, run, muscle, water, protein, breakfast, med_morning, skincare, teeth, duolingo, bowel, med_noon, med_night, bath, nightcare, croquis（投稿まで） の17項目 ＋ 別枠の manga
- `checklist_days` — 日単位のテキスト
  - `date` (date, PK), `manga_note` (text), `memo` (text), `updated_by` (text), `updated_at` (timestamptz)

RLS は有効化し、authenticated ユーザーに全操作を許可するポリシー1本と、両テーブルへの grant を設定します（詳細は `schema.sql`）。

## セットアップ（初回のみ、管理側の作業）

1. Supabase SQL Editor で `schema.sql` を実行する
2. このリポジトリの GitHub Pages を有効化する（main ブランチ / root）
3. Supabase の Auth URL Configuration に、このアプリの URL `https://wada-retsu.github.io/retsuura-checklist/` を Redirect URL として追加する（招待・パスワード再設定リンクの着地点のため）

## 通知（Web Push）

毎晩、その日の達成数（x / 16）を、登録した全端末にプッシュ通知で送ります。

### 仕組み

- GitHub Actions（`.github/workflows/nightly-push.yml`）が15分おきに `notify/send.js` を実行します
- `send.js` は Supabase の `checklist_settings` を読み、設定した時刻（JST）まで最大16分待機してから、その日の `daily_checks` を数えて `push_subscriptions` の全端末へ送信します
  - すでに当日分を送信済み（`last_notified_date` が今日）なら送りません
  - 設定時刻を20分以上過ぎていたら送りません（遅れての誤送信防止）
  - 購読が1件もない場合は送信済みにしません
  - 404/410 が返った購読（無効になった端末）は自動で削除します
- リポジトリの Secrets に `SUPABASE_SERVICE_KEY` と `VAPID_PRIVATE_KEY` が必要です（管理側で設定。フロントエンドには公開鍵だけを埋め込んでいます）

### 受け取り方（端末ごと）

1. アプリをホーム画面に追加して、ホーム画面のアイコンから開きます（iPhone の Safari タブでは通知が使えません）
2. ログイン後、「通知」カードの「通知をONにする」を押して、通知を許可します
3. その端末が `push_subscriptions` に登録され、両方の端末に同じ通知が届くようになります

### 時刻とON／OFF

- 「通知」カードの「夜の通知」で、ON／OFF と通知する時刻を変えられます
- この設定は2人で共有です（`checklist_settings` の id=1 の1行）。どちらが変えても両方に反映されます

### 関連ファイル

- `sw.js` — プッシュを受けて通知を表示し、タップでアプリを開く Service Worker
- `manifest.json` / `icon-192.png` / `icon-512.png` / `apple-touch-icon.png` — ホーム画面追加用
- `notify/send.js` / `notify/package.json` — 送信用スクリプト（web-push 使用）

## アイコンについて

ティール（#4E9A94）の角丸四角に白いチェックマークのシンプルなアイコンを同梱しています（`icon-192.png` / `icon-512.png` / `apple-touch-icon.png`）。
