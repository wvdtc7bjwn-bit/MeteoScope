# MeteoScope

雨雲が近づく時刻、観測点の気温の変化、地震で揺れた地域を、ひとつの地図で確認できる気象・防災ウェブアプリです。スマートフォンとPCに対応し、主な地図は登録や位置情報の許可なしで使えます。

**[MeteoScopeを開く](https://meteoscope.pages.dev/)** · [更新履歴](CHANGELOG.md) · [データの出典](DATA_SOURCES.md)

[![スマホ横画面の雨雲レーダー。西日本に拡大し、左下に観測と予測を切り替える時間軸を表示](docs/images/landscape/radar.jpg)](docs/images/landscape/radar.jpg)

*スマホ横画面の雨雲レーダー。西日本に拡大すると、雨の強い場所と時間軸を同時に確認できます。*

## 見たい情報を開く

| 表示 | 地図で確認できること |
| --- | --- |
| [レーダー](https://meteoscope.pages.dev/?tab=radar) | 雨雲の観測と予測を時間軸でたどる。天気分布、実況天気図、ひまわり、雷にも切り替えられます。 |
| [アメダス](https://meteoscope.pages.dev/?tab=amedas) | 気温・降水量・風速・湿度・気圧・積雪を、観測点の値とグラフで見る。 |
| [警報](https://meteoscope.pages.dev/?tab=warnings) | 警報・注意報の対象市区町村、早期注意情報、キキクル、指定河川洪水予報を確認する。 |
| [台風](https://meteoscope.pages.dev/?tab=typhoon) | 気象庁発表の台風の進路・予報円・強風域を確認する。 |
| [地震](https://meteoscope.pages.dev/?tab=earthquake) | 震源、各地の震度、震央分布、津波情報と潮位を調べる。下部の地震ボタンを素早く2回タップすると火山表示に切り替わります。 |

下部のタブで情報を切り替えます。要約パネル上端のバーを上に引くと詳細が開き、地図上の凡例ボタンで色や記号の意味を確認できます。右側のレイヤーボタンでは、地形など地図に重ねる情報を切り替えられます。

## 天気と警報を地図で見る

画像を選ぶと、横画面の全体を拡大できます。

<table>
  <tr>
    <th scope="col" align="center">実況天気図</th>
    <th scope="col" align="center">ひまわりの全球表示</th>
  </tr>
  <tr>
    <td align="center">
      <a href="docs/images/landscape/surface-chart.png"><img src="docs/images/landscape/surface-chart.png" width="360" alt="日本付近の前線と高気圧・低気圧を表示した実況天気図"></a>
    </td>
    <td align="center">
      <a href="docs/images/landscape/himawari-globe.jpg"><img src="docs/images/landscape/himawari-globe.jpg" width="360" alt="ひまわりのカラー画像を地球儀に表示し、左下に観測時刻を表示"></a>
    </td>
  </tr>
  <tr>
    <th scope="col" align="center">天気分布予報</th>
    <th scope="col" align="center">警報・注意報</th>
  </tr>
  <tr>
    <td align="center">
      <a href="docs/images/landscape/weather-distribution.png"><img src="docs/images/landscape/weather-distribution.png" width="360" alt="晴れ・曇り・雨などの予報を日本地図に色分けした天気分布"></a>
    </td>
    <td align="center">
      <a href="docs/images/landscape/warnings.png"><img src="docs/images/landscape/warnings.png" width="360" alt="九州周辺の警報・注意報の発表地域を色分けした地図"></a>
    </td>
  </tr>
</table>

## 地震・津波を地図で見る

### 過去の地震と各地の震度

[![スマホ横画面の震度分布。地図に震源と細分区域ごとの最大震度、要約パネルに最大震度と長周期地震動の最大階級を表示](docs/images/landscape/earthquake-intensity.png)](docs/images/landscape/earthquake-intensity.png)

「過去の地震」では、期間や最大震度を指定して検索できます。結果を選ぶと地図で震源や各地の震度を確認でき、拡大すると観測点ごとの震度が表示されます。要約パネルには地震の規模と深さに加え、発表がある場合は長周期地震動の最大階級も表示します。「過去の地震」はアーリーアクセスで利用できます。

速報や震源情報のテロップは、同じ地震の確定震度（震源・震度情報）を受信すると消えます。地図の震度表示は通常10秒間表示します。発表元の通信状況によって受信時刻は変わります。

### 津波の警報と観測

[![スマホ横画面の津波情報。日本海側の海岸線を警報区分で色分けし、観測点に津波の高さを表示](docs/images/landscape/tsunami-observations.jpg)](docs/images/landscape/tsunami-observations.jpg)

津波警報・注意報の発表区域を海岸線の色で示し、観測点ごとの津波の高さを地図で確認できます。画像は気象庁の過去の発表資料をもとにした表示例です。[気象庁の発表資料](https://www.jma.go.jp/jma/press/2401/01a/kaisetsu202401011810.pdf#page=4)

## 観測値の変化を読む

[![スマホ横画面のアメダス。東京周辺の観測値と東京観測点の気温グラフ](docs/images/landscape/amedas.jpg)](docs/images/landscape/amedas.jpg)

観測点を選ぶと、左下の要約パネルで気温の推移を確認できます。詳細パネルを開くと、地点の観測値やグラフ、全国ランキングを見られます。対応する地点では、気温を平年値と比較できます。

縦画面のキキクルやアメダスの詳細グラフも掲載しています。[画面ギャラリーと撮影条件](docs/images/README.md)

## 地図と一緒に使える機能

| 週間天気予報 | 自治体の防災マップ |
| --- | --- |
| [![東京地方の週間天気予報を横画面で表示](docs/images/landscape/weekly-weather.jpg)](docs/images/landscape/weekly-weather.jpg) | [![東京都千代田区のハザードマップを探す防災マップ画面](docs/images/landscape/disaster-map.jpg)](docs/images/landscape/disaster-map.jpg) |

- **週間天気予報**　地域を選ぶと、天気・気温・降水確率を一覧できます。
- **防災マップ**　自治体のハザードマップや手元のPDF・画像を開き、目印やメモを端末に保存できます。[掲載方針](docs/municipal-hazard-maps.md)
- **地震シミュレーション**　震源や想定地震を選び、P波・S波の広がりと模擬震度を確認できます。[計算モデル](docs/earthquake-simulation.md)
- **地域の投稿**　ログインすると、天気、季節の変化や周辺の危険を雨雲レーダーに投稿できます。位置は端末内で約2km単位に丸められ、投稿は12時間表示されます。
- **防災ツール**　機能メニューから防災情報の一覧、年表、クイズを開けます。
- **数値計算**　気象の計算や数値実験をブラウザー内で実行し、計算過程の確認やCSV保存ができます。[計算項目と適用範囲](docs/numerical-calculation.md)

設定ではマイエリア、タブの表示・順番、日本語・英語、ライト・ダークを変更できます。起動時のタブや地図範囲、地震・津波への自動移動、地図の情報量も調整できます。Liquid Glass効果は設定で無効にできます。パネルの透け具合やぼかしも調整できます。[カスタマイズの詳細](docs/customization.md)

iPhone・iPadではSafariの共有メニューから「ホーム画面に追加」を選び、アプリとして開けます。Web版と同じ画面・機能を使用します。メンテナンスなどのお知らせは「設定 → 地域・通知」から有効にできます。

<details>
<summary>アーリーアクセスで使える機能</summary>

利用にはアカウントへのログインと管理者の許可が必要です。

| 機能 | 内容 |
| --- | --- |
| 緊急地震速報（EEW） | Wolfx経由の予報・警報、予想震度とP波・S波の概算表示。アプリを閉じている間のEEWのWebプッシュ配信はありません。 |
| 過去の地震検索・USGS | 期間、震度、地図上の範囲などで地震を検索。USGSの世界の地震情報を表示。 |
| 震源近傍の地震検索 | 地図上の地点を選び、半径50km以内の過去の地震を検索。 |
| 天気図の期間拡張・高層気象 | 過去7日分の天気図、エマグラム、GFS地点モデル。 |
| 現在地の推定気温 | 標高や周辺環境を考慮した推定値と、気象庁の推計気象分布への切り替え。 |
| スキー場レイヤー | 11月1日から5月31日まで、施設ごとの気温・積雪深・風速のモデル値を表示。 |
| 防災チャット | 公開資料を参照した回答とGemma 4による説明・翻訳。[利用条件とデータの取り扱い](docs/warning-chat.md) |

</details>

公開版では「設定 → アーリーアクセス」で許可状態を確認できます。利用可能な機能はアカウントの許可内容によって異なります。

## データと利用上の注意

MeteoScopeは、気象庁などの公開情報を加工・可視化する非公式アプリです。表示の更新は通信や配信元の状況に左右されます。避難や安全に関わる判断には、気象庁や自治体の最新発表を確認してください。

[データの出典・加工・利用条件](DATA_SOURCES.md) · [利用規約](https://meteoscope.pages.dev/terms.html) · [プライバシーポリシー](https://meteoscope.pages.dev/privacy.html) · [サポート](https://meteoscope.pages.dev/support.html)

## 開発

Node.js 22 と Python 3.12 を推奨します。Windows PowerShellでは必要に応じて `npm.cmd` を使用してください。

```sh
npm ci
npm run dev
```

ローカルのアプリは `http://localhost:5173/` で開けます。全回帰テストは `npm test`、配信用のビルドは `npm run build` で実行します。ビルド後に地図Workerの成果物も検証します。

| 配置 | 役割 |
| --- | --- |
| `src/` | 画面、地図、データ取得、設定、PWAのクライアント処理 |
| `functions/` | Cloudflare Pages Functions のAPI |
| `workers/`、`migrations/` | 独立Workerとデータベースのマイグレーション |
| `Tests/`、`scripts/` | 回帰テスト、データ作成・検証スクリプト |
| `public/data/`、`docs/` | 配信用データ、設計・運用資料 |

GitHub ActionsはPRとmainでテスト・ビルドを検証します。本番はCloudflare Pagesです。独立Workerの公開やDB変更には個別の手順があります。[開発・保守ガイド](docs/maintenance.md) · [Cloudflare 公開手順](docs/deployment.md)

### 謝辞

地震シミュレーションの計算コードと想定震源域を公開し、MeteoScopeへの移植・利用を許可いただいた itachi-kun-itc に感謝します。[WE-Simulator](https://itachi-kun-itc.github.io/WE-Simulator)

ボタン、スイッチ、モーダルのガラス効果に、Kelvin Zhang（0kzh）が公開したGlisseのコードを利用しています。[Glisse](https://github.com/0kzh/glisse) · [MITライセンス](public/licenses/glisse.txt)
