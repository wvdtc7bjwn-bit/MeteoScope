# MeteoScope震央分布アーカイブ

気象庁「日々の震源リスト」の日別データをD1へ保存し、Web版へ震央分布を返す専用Workerです。

Web版の地震表示はP2P地震情報と気象庁防災情報XMLを使用し、EEWは別のWolfx受信処理です。

## 公開API

- `GET /api/earthquakes/distribution`

履歴、最新地震、観測点、WebSocketのAPIは廃止しました。

## D1

震央分布と気象庁XMLの保管に使用する主なテーブルは次のとおりです。

- `jma_daily_hypocenter_days`
- `jma_daily_hypocenter_sync`
- `jma_xml_hypocenters`
- `jma_xml_feed_entries`

旧DMDATA受信で使用していた`earthquake_history`、`station_intensities`、`tsunami_history`、`meteoscope_worker_state`は`0003_remove_dmdata.sql`で削除します。

## Cloudflare設定

`DMDATA_API_KEY` Secret、Durable Object binding、DM-D.S.S関連の変数は不要です。WorkerのD1 binding `EQ_D1`と既存Cronを使用します。

## デプロイ

Workerは必ずリポジトリ直下から次の専用コマンドでデプロイします。

```sh
npm run deploy:earthquake-worker
```

このコマンドはWorker本体の通常デプロイ、`wrangler.toml`に定義したCronトリガーの再適用、本番デプロイ状態の確認を順番に行います。途中で失敗した場合は終了コードも失敗となります。

`wrangler versions upload` / `wrangler versions deploy`だけではCronトリガーの変更が反映されないため、このWorkerでは単独使用しません。

本番切替時は、現在の地震表示を途中で止めないよう次の順番で実行します。

1. `npm run deploy:earthquake-worker`でこのWorker本体とCronをデプロイし、`v2` migrationで旧`MeteoScopeEarthquakeHub`と保存内容を削除する。
2. `npx wrangler d1 migrations apply EQ_D1 --remote --config workers/earthquake-realtime/wrangler.toml`を実行し、`0003_remove_dmdata.sql`で旧DMDATA用4テーブルを削除する。
3. Pagesの`HYPOCENTER_ARCHIVE` service bindingを反映してWeb版をデプロイする。
4. `npx wrangler secret delete DMDATA_API_KEY --config workers/earthquake-realtime/wrangler.toml`で旧Secretを削除する。

Secretの値はコード、README、ログへ記録しません。

## 日別震源リストのgzip移行

731日間の保存期間は維持します。同じ行の `payload_json` を、従来のJSONから `gzip:v1:` で始まるBase64付きgzipへ置き換えます。`payload_bytes` は展開後のUTF-8バイト数です。日付、件数、取り込み時刻は更新しません。Workerは両形式を読み取れます。

1. `JMA_DAILY_GZIP_WRITES = "false"` のまま、両形式に対応したWorkerを公開します。本番の震央分布APIで現在のJSONが表示できることを確認し、移行前のD1 Time Travelのブックマークを控えます。
2. `CLOUDFLARE_API_TOKEN` に対象D1への権限がある認証をセットして、まず確認だけを実行します。適用する場合のみ `--apply` を指定します。本番APIがgzipに対応していることを確認できるまで適用は止まります。

   ```sh
   npm run data:migrate:earthquake-gzip -- --limit 10
   npm run data:migrate:earthquake-gzip -- --limit 10 --apply
   ```

3. 最初の少数件を適用したら、該当日とJSONが残る日を含む範囲を本番APIで確認します。残りは `--limit 30 --apply` を繰り返すか、出力の `nextAfter` を `--after YYYY-MM-DD` に指定して続けます。`unverifiable` は照合できなかった行、`changed` は同時更新や削除があった行、`no_savings` は保存サイズが縮まらなかった行です。いずれもその行は更新されません。再実行時はgzip化済みの行を対象から外します。
4. 移行を確認してから `JMA_DAILY_GZIP_WRITES = "true"` にし、新着の保存もgzipへ切り替えます。圧縮が失敗した場合やサイズが縮まらない場合はJSONで保存します。

旧Workerへの切り戻しが必要な場合は、新着のgzip保存を無効にしたうえで、両形式を読めるWorkerを維持しながら `npm run data:migrate:earthquake-gzip -- --mode json --limit 30 --apply` を実行します。gzipの候補が残っていないことを確認してから旧Workerに戻します。
