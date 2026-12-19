# 公開と検証

本番サイトは [Cloudflare Pages](https://meteoscope.pages.dev/) です。GitHub Actions は検証を行い、GitHub Pages への公開は行いません。

## Pages

Cloudflare Pages の既存プロジェクト `meteoscope` に Git リポジトリを接続し、Git 連携を唯一の本番公開経路にすることを推奨します。

| 設定 | 値 |
| --- | --- |
| Production branch | `main` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | リポジトリのルート |
| Node.js | 22 |
| Vite base | `/` |

Pages Functions はルートの `functions/` から配信されます。API は同一オリジンの `/api/` を使用します。Vite 開発サーバーの `METEOSCOPE_API_TARGET` は開発用プロキシの接続先です。Pages のビルドに `GITHUB_PAGES` を設定する必要はありません。

`wrangler.toml` の D1 `NOTIFICATIONS_DB`、Workers AI `AI`、Service Binding `HYPOCENTER_ARCHIVE` を確認してください。サービスの接続先は `meteoscope-earthquake-realtime` です。防災マップの管理機能を使う場合は R2 バインディング `DISASTER_MAPS` も必要です。

Pages の本番環境に必要な秘密情報はダッシュボードの Secrets に設定します。管理機能には `ADMIN_PASSWORD`、`ADMIN_SESSION_SECRET`、クイズには `QUIZ_PASSWORD_PEPPER`、`QUIZ_RATE_LIMIT_SECRET`、フィードバックには `FEEDBACK_RATE_LIMIT_SECRET` が必要です。最後の値がない場合、投稿は 503 を返します。地震 Worker の管理連携には両環境に同じ `METEOSCOPE_ADMIN_SERVICE_TOKEN` を設定します。Cloudflare 利用状況の取得には権限を限定した `CLOUDFLARE_ANALYTICS_API_TOKEN` または `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ZONE_ID` を設定します。値を Git に保存しないでください。

既存の D1 データとバックアップを確認し、必要な未適用マイグレーションだけを適用してください。例として `npx wrangler d1 migrations apply meteoscope-notifications --remote --config wrangler.toml` を使用できます。フィードバックの保存形式は既存の `app_records` を維持し、レート制限は `0005_quiz_accounts.sql` のテーブルを使用します。

Pages の Git 連携状況、ビルド設定、Bindings、Secrets はリポジトリから確認できません。ダッシュボードで確認し、Git 連携を使う場合は同じ本番に対する別の Direct Upload ジョブを無効にしてください。GitHub の Pages 設定にも旧公開が残っていれば無効にしてください。

## 独立 Worker

Pages のビルドでは独立 Worker は更新されません。以下は承認後に実行する手順です。事前に対象アカウント、D1、既存の Cron と Secrets を確認してください。

- 地震 Worker は `workers/earthquake-realtime/wrangler.toml` を使用します。`EQ_D1` を確認し、`DISCORD_EARTHQUAKE_WEBHOOK_URL` と管理連携用の `METEOSCOPE_ADMIN_SERVICE_TOKEN` を Secrets に設定します。Discord地震投稿にロールメンションは付きません。通知専用 Worker の `workers/discord-realtime/wrangler.toml` にも `DISCORD_EARTHQUAKE_WEBHOOK_URL` を設定します。`npm run deploy:earthquake-worker` はリモート D1 マイグレーション、Worker デプロイ、Cron 適用を行います。既存設定と移行内容を確認してから実行してください。
- 通知保守 Worker は `wrangler.push.toml` を使用します。`NOTIFICATIONS_DB` を確認し、`npx wrangler secret put PUSH_CHECK_TOKEN --config wrangler.push.toml` でチェック用 Secrets を設定できます。Web Push を環境変数で管理する場合は `VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`VAPID_SUBJECT` の既存運用も確認します。承認後に `npx wrangler deploy --config wrangler.push.toml` を実行します。

## CI とローカル確認

`npm ci`、`npm test`、`npm run build` を実行します。Python 3 が PATH に必要です。別の実行ファイルを使う場合は `METEOSCOPE_TEST_PYTHON` を設定します。PR と main の検証には Node 22 と Python 3.12 を使用します。地震 Worker の CI は Wrangler の dry-run のみです。

iOS のホーム画面版は同じ Web/PWA コードを使用します。実機 Safari の表示、通知、Service Worker の更新は別途確認してください。このリポジトリに Xcode プロジェクトはありません。
