# 強震モニタの導入と観測点の更新

MeteoScopeの地震レイヤーに観測点のRGBを表示する。データは観測時刻を日本時間で表示し、観測時刻から10秒経過すると地図上の色を消して「データ遅延」を表示する。前のフレームと同じ色であればMapLibreのソースを更新しない。地震タブから離れる、火山へ切り替える、ページが非表示になる、またはレイヤーをOFFにすると購読を終了する。

## データの出典とバージョン

- 観測点は [ingen084の v2026.12.03](https://github.com/ingen084/kyoshin-monitor-observation-points/releases/tag/v2026.12.03) のマスターJSONを使用する。2026年12月9日の確認では公開最新版で、データの最終更新コミット [3b48d138](https://github.com/ingen084/kyoshin-monitor-observation-points/commit/3b48d138a419e8d65c38ce757e8e5a51e914f57d) と内容が一致した。
- EQ-Signalの配信ピクセル、表示座標、生成元の順序を1,628点すべて確認した。最新版には HKD063、HKD126、ISK006、TKY023 の4点が加わり、有効点は1,632点。共通点の地理座標は一致し、公開データの中心＋オフセットで比較すると26点の採色位置が変わった。旧EQ-SignalのCloudflare側は中心のみを使っていたため、移行時に公開元指定の中心＋オフセット方式を採用した。
- 元のJSONファイルの SHA-256 は `eee820f22c8531a839fbb2c14b121b7d19280564cf843c55c0b70c70680e6b8d`。生成した配信・描画用テーブルは同じ静的ファイルを読み、順序と座標から算出した `v` が一致する場合にだけ受信を認める。
- 観測点テーブルには [MITライセンスと著作権表示](../public/licenses/kyoshin-observation-points-MIT.txt) を付属させる。強震モニタ画像やRGBの公開配信には、観測点テーブルとは別に [防災科研の利用条件](https://www.kyoshin.bosai.go.jp/ja/about_kmoni/) が適用される。公開条件は利用形態ごとに確認し、許諾された取得先・加工・再配信範囲が確認できるまで実データ設定を入れない。

次回のデータ更新では、同じタグのマスターJSONとLICENSEを用意し、元データの点数と変更されたピクセルを確認してから次を実行する。生の配布物やEQ-Signalの認証情報を作業ツリーへコピーする必要はない。

```powershell
node scripts/generate-kyoshin-stations.mjs <intensity-points.jsonのパス> <LICENSEのパス>
node --test Tests/KyoshinTests.mjs
```

テーブルの更新では Worker とフロントエンドを同じリビジョンで配布する。切り替え中に異なるバージョンを受信したクライアントは点を描かず、再接続を試みる。

## ローカル検証

1. `npm.cmd run dev` で起動し、`http://localhost:5173/?tab=earthquake` の「地震レイヤー → 強震モニタ」をONにする。ループバック接続に限り、防災科研の公式画像を個人の端末内で取得・表示する。公開環境の配信経路や記録には使わない。`&kyoshin=demo` を付けると合成データを確認できる。
2. WebSocketとDurable Objectも通す場合は、別ターミナルでローカルのWranglerを起動する。

   ```powershell
   npx.cmd --yes wrangler@4.95.0 dev --local --config workers/kyoshin/wrangler.toml --ip 127.0.0.1 --port 8787 --var 'KYOSHIN_LOCAL_DEMO:true' --var 'KYOSHIN_ALLOWED_ORIGINS:http://localhost:5173'
   ```

   開発サーバーで `http://localhost:5173/?tab=earthquake&kyoshin=worker` を開く。強震モニタをONにするとローカルWorkerへ接続し、「合成データのデモです。」と表示される。
3. `node --test Tests/KyoshinTests.mjs` で解析、鮮度、購読と復元を確認する。`npm.cmd test` と `npm.cmd run build` で既存機能も検証する。

## 本番の利用許可と配信設定

管理画面のアカウント一覧で、アーリーアクセスを許可した利用者に「強震モニタ」の利用を個別に許可する。両方の権限があるアカウントにのみ地震レイヤーの項目を表示する。アーリーアクセスを解除すると強震モニタの許可も消える。

MeteoScopeの既存地図と静的配信を使用し、専用のWorkerにSQLite型Durable Object `KyoshinHub` を1個追加する。全接続が同じ名前から得たオブジェクトを購読する。従来のEQ-Signalハブとアカウント・名前が同じでも同一オブジェクトにはならないため、切り替え前に旧取得を停止していることを確認する。既存のEEWや地震履歴とは接続を共有しない。

| 設定 | 場所 | 意味 |
| --- | --- | --- |
| `KYOSHIN_SOURCE_MODE` | 専用Worker | 本番の試験運用では `demo`。許諾済みの画像サーバーで `gif`、許諾済みの整形済みデータで `snapshot` |
| `KYOSHIN_GIF_BASE_URL` | 専用Worker | `gif` 時に許諾されたHTTPSオリジン。使用するパスは `/data/map_img/RealTimeImg/jma_s/YYYYMMDD/YYYYMMDDhhmmss.jma_s.gif` |
| `KYOSHIN_SNAPSHOT_URL` | 専用Worker | `snapshot` 時の許諾済みHTTPS JSONエンドポイント。下記のデータと同じ `v` が必要 |
| `KYOSHIN_REUSE_APPROVED` | 専用Worker | 実データの加工・配信範囲を確認した管理者が `true` を設定 |
| `KYOSHIN_FEED` | Cloudflare Pages | 非公開の `meteoscope-kyoshin` に接続するサービスバインディング |

Pagesの `/api/kyoshin/ws` はMeteoScopeのオリジンを検証し、セッションのハッシュのみを非公開Workerに渡す。WorkerはWebSocket接続時と各フレームの配信直前に、D1上でセッションの有効期限と両方の権限を確認する。権限を失った接続には配信せず切断し、アプリは観測点と操作項目を消す。デプロイは専用Worker、Pagesの順に行う。Cloudflareの公開URLやプレビューURLは専用Workerに付けない。

実観測の配信に切り替える場合は、利用条件と上流の負荷条件を確認してから承認済みの取得先を設定する。`demo` に戻すと、実観測の取得を停止して合成データに切り替えられる。

互換フォーマットは `{type:"kyoshin",source:"kyoshin",timestamp,data:{t,s,p,v}}`。`t` はUnixミリ秒、`s` は `[352,400]`、`p` は `[index,r,g,b]` の配列。最新版の `v` を送信する。画像モードは静止GIF87a/89aを解析し、局所パレット・透明色・インターレース・論理画面内のサブ画像に対応する。複数フレーム、切り詰め、不正サイズ・パレット・画素列は失敗として扱う。圧縮画像は最大512 KiB、1回の取得は本文込み最大1.8秒、画像URLは2候補まででリダイレクトは拒否する。障害時はハブが最大30秒まで待ち、ブラウザーもジッター付きで最大30秒の再接続間隔を使う。

## 無料枠で成立する条件

Cloudflare公式仕様では、WorkersとPages Functionsで同一アカウントの100,000受信リクエスト／日を共有する。静的アセットはFunctionsを通さない場合はこの枠を使わない。Durable Objectsは別に100,000リクエスト／日、13,000 GB-s／日、SQLiteの100,000行書き込み／日。WebSocketはアップグレードがリクエストになり、DOの送信メッセージはリクエストに加算されない。受信アプリメッセージの計上は20件に1件、本クライアントは送信しない。Alarmは1実行ごとに計上し、`setAlarm` はストレージ操作として別に見積もる。上流の外部fetchはWorkersへの受信リクエストではなく、1実行最大50サブリクエストの枠で評価する。Workersの初期ルーティング処理とDOのAlarm内CPUは別の制限。

| 想定 | ハブの追加利用量の概算 |
| --- | --- |
| 閲覧者ゼロ | 取得も定期Alarmも停止。最後の接続終了後に予約済みAlarmが1回起きる場合は、上流取得せずに終了 |
| 少人数で8時間、20接続／日 | 約1,920 Alarmと約1,920回のAlarm設定。20 Worker受信リクエスト、DO約1,940リクエスト。8時間連続で課金対象なら約3,686 GB-s |
| 24時間継続、1,000接続／日 | 約5,760 Alarmと約5,760回のAlarm設定。1,000 Worker受信リクエスト、DO約6,760リクエスト。全時間が課金対象なら11,059.2 GB-sで、同枠に残るのは約1,940.8 GB-s |
| 上流障害・集中再接続、20,000接続試行／日 | 最高20,000 Worker受信リクエストと追加DO接続処理。Alarmは1区間15回の取得判定、最大30外部fetch。後退待ちで上流試行数を削減。同時接続はハブで128に制限 |

時間見積もりは128 MB（0.128 GB）換算で、実測値ではない。配信中のD1認証は最大で1秒に1クエリにまとめる。読み取り行数は接続中のセッション数に応じて増えるため、少人数に限定した運用でアカウント全体の利用量を確認する。短時間の接続を繰り返す場合は起動時Alarmと読み出しが増える。SQLiteには毎フレームの書き込みを行わない。24時間のハブを2個動かすと約22,118 GB-s／日なので、旧EQ-Signalハブと並行したままでは想定が成立しない。

公式資料 [Workers 料金](https://developers.cloudflare.com/workers/platform/pricing/) · [Workers 制限](https://developers.cloudflare.com/workers/platform/limits/) · [Pages Functions 料金](https://developers.cloudflare.com/pages/functions/pricing/) · [Durable Objects 料金](https://developers.cloudflare.com/durable-objects/platform/pricing/) · [Alarm](https://developers.cloudflare.com/durable-objects/api/alarms/) · [WebSocket Hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
