# MeteoScope

**雨雲の動きから、揺れの広がりまで。**

雨雲、気温、警報、台風、地震をひとつの地図で。出かける前の天気や、気になる地域の防災情報をブラウザで確認できます。

**[MeteoScopeを開く](https://meteoscope.pages.dev/)** · [更新履歴](CHANGELOG.md) · [データの出典](DATA_SOURCES.md)

スマートフォン・PCに対応。主な地図はアカウント登録なしで、位置情報を許可せずに使えます。

<p align="center">
  <a href="https://meteoscope.pages.dev/?tab=radar"><img src="docs/images/screens/radar.jpg" width="30%" alt="雨雲レーダーを開く。日本周辺の雨雲と観測・予測の時間軸"></a>
  <a href="https://meteoscope.pages.dev/?tab=amedas"><img src="docs/images/screens/amedas-station.jpg" width="30%" alt="アメダスを開く。東京周辺の観測点と東京の気温グラフ"></a>
  <a href="https://meteoscope.pages.dev/?tab=earthquake"><img src="docs/images/screens/earthquake-intensity.jpg" width="30%" alt="地震情報を開く。最大震度4を観測した熊本県熊本地方の地震"></a>
</p>

<p align="center"><sub>雨雲レーダー · アメダスの地点観測 · 地震の震度分布</sub></p>

## 目的から開く

- **[レーダー](https://meteoscope.pages.dev/?tab=radar)**　雨雲の観測と予測を時刻スライダーでたどる
- **[アメダス](https://meteoscope.pages.dev/?tab=amedas)**　観測点を選び、気温や降水量の推移を見る
- **[警報](https://meteoscope.pages.dev/?tab=warnings)**　警報・注意報の対象地域やキキクルを確かめる
- **[台風](https://meteoscope.pages.dev/?tab=typhoon)**　気象庁の進路・予報円と海外モデルの資料を見る
- **[地震](https://meteoscope.pages.dev/?tab=earthquake)**　震央と震度を確認し、津波情報や潮位を見る

### 地図の操作

スマートフォンでは、下部タブをタップするか、選択中のボタンを左右にスライドして表示を切り替えます。選択背景が指に合わせて移動し、指を離すと移動先のタブに収まります。要約パネルを上に引き出すと詳しい情報が開き、右側のレイヤーボタンで地図に重ねる情報を選べます。

位置情報を許可すると、右側の現在地ボタンで現在地に移動できます。ボタンを長押しすると、地図上の現在地マーカーの表示・非表示を切り替えられます。

### ガラス調の表示を調整する

タブやモーダルには、背後の地図が透けるガラス調の表示があります。設定の「一般 → 外観 → 背景の透け具合」で、標準・半透明・不透明を選べます。「半透明」では濃さとぼかしの強さを個別に調整できます。

## 画面で見るMeteoScope

画面例は2026年12月6日のものです。下の画像はクリックで拡大できます。[画面画像と出典](docs/images/README.md)

### 雨雲から全球の雲まで

「レーダー」で時刻スライダーを動かすと、雨雲の観測と予測を順に確認できます。見たい情報に合わせて、同じタブ内で表示を切り替えます。

- **天気分布**　晴れ・曇り・雨などの分布予報を地図で見る。気温や降雪量の分布にも切り替えられます。
- **天気図**　低気圧や前線、等圧線の位置を確認する。
- **衛星**　ひまわりの画像で雲の広がりを見る。日本周辺の平面と、ひまわりから見える範囲の全球を切り替えられます。
- **雷**　雷の活動度の分布を見て、時刻を変えながら推移をたどる。

<p align="center">
  <a href="docs/images/screens/weather-distribution.jpg"><img src="docs/images/screens/weather-distribution.jpg" width="23%" alt="日本周辺の天気分布予報"></a>
  <a href="docs/images/screens/surface-chart.jpg"><img src="docs/images/screens/surface-chart.jpg" width="23%" alt="低気圧・前線・等圧線を表示した実況天気図"></a>
  <a href="docs/images/screens/himawari-globe.jpg"><img src="docs/images/screens/himawari-globe.jpg" width="23%" alt="気象衛星ひまわりのカラー画像を全球表示"></a>
  <a href="docs/images/screens/lightning.jpg"><img src="docs/images/screens/lightning.jpg" width="23%" alt="雷の解析を表示した日本周辺の地図"></a>
</p>

<p align="center"><sub>天気分布 · 実況天気図 · ひまわりの全球表示 · 雷</sub></p>

### 観測点を選んで、変化を見る

「アメダス」で気温・降水量・風速・湿度・気圧・積雪を切り替えられます。地図上の観測点やランキングの地点を選ぶとグラフが開きます。気温は昨日から今日までの推移をたどり、対応する観測点では平年の最高・最低気温と見比べられます。

<p align="center">
  <a href="docs/images/screens/amedas-map.jpg"><img src="docs/images/screens/amedas-map.jpg" width="29%" alt="アメダス観測点の気温を色分けした全国地図"></a>
  <a href="docs/images/screens/amedas-chart.jpg"><img src="docs/images/screens/amedas-chart.jpg" width="56%" alt="東京観測点の気温の推移。実況と平年の最高・最低気温を表示"></a>
</p>

<p align="center"><sub>全国のアメダス気温 · 東京観測点の詳細グラフ</sub></p>

### 警報の対象地域と大雨の危険度を調べる

「警報」の「発表」では、市区町村を選んで警報・注意報の内容を確認できます。「早期」では警報級の現象の可能性、「キキクル」では大雨による土砂災害や浸水害の危険度の分布を確認できます。「河川」では指定河川洪水予報を表示します。

<p align="center">
  <a href="docs/images/screens/warnings.jpg"><img src="docs/images/screens/warnings.jpg" width="30%" alt="警報・注意報の対象地域を色分けした地図"></a>
  <a href="docs/images/screens/kikikuru.jpg"><img src="docs/images/screens/kikikuru.jpg" width="30%" alt="九州北部などの土砂キキクルの分布"></a>
  <a href="docs/images/screens/early-warning.jpg"><img src="docs/images/screens/early-warning.jpg" width="30%" alt="早期注意情報を西日本周辺で表示した地図"></a>
</p>

<p align="center"><sub>警報・注意報 · 土砂キキクル · 早期注意情報</sub></p>

### 台風の進路を追い、地震の分布を読む

「台風」では気象庁の進路・予報円、強風域・暴風域を確認できます。「海外モデル」に切り替えると、提供元と基準時刻を選び、ECMWFやNOAAの数値予報を比較できます。

「地震」の「最近の地震」では、細分区域の最大震度を四角、観測点の震度を丸で表示します。「震央分布」では日付・範囲・規模・深さで地震を絞り込み、活断層やプレート境界を重ねたり、立体で見たりできます。

<p align="center">
  <a href="docs/images/screens/typhoon-models.jpg"><img src="docs/images/screens/typhoon-models.jpg" width="30%" alt="台風の海外モデル。ECMWFやNOAAの予測進路を色分け"></a>
  <a href="docs/images/screens/earthquake-epicenters.jpg"><img src="docs/images/screens/earthquake-epicenters.jpg" width="30%" alt="九州周辺の震央分布。日付を指定して震央を地図に表示"></a>
</p>

<p align="center"><sub>台風の海外モデル比較 · 九州周辺の震央分布</sub></p>

## もっと使う

- **自分の見たい情報をまとめる**　設定でマイエリア、タブの並び順、ライト・ダーク、日本語・英語を選べます。対応ブラウザではホーム画面に追加できます。
- **週間予報を確認する**　メニューの「週間天気予報」から地域を選び、天気・気温・降水確率を見られます。
- **防災マップを調べる**　自治体のハザードマップや手元のPDF・画像を開き、目印やメモを端末に保存できます。[防災マップの掲載方針](docs/municipal-hazard-maps.md)
- **地震の仕組みを学ぶ**　震源や想定地震を選び、P波・S波の広がりと模擬震度を再生できます。[地震シミュレーションの計算モデル](docs/earthquake-simulation.md)
- **地域の様子を共有する**　ログインすると、天気・積雪、季節の変化、周辺の危険を雨雲レーダーに投稿できます。投稿位置は端末内で約2km単位に丸められ、投稿は12時間表示されます。

メニューからは、防災情報まとめ、災害の年表、雲の分類図鑑、高層天気図、気象計算やクイズも開けます。地震・台風情報やアメダスランキングは画像にして共有できます。

<details>
<summary>アーリーアクセス</summary>

先行機能の利用にはアカウントへのログインと管理者の許可が必要です。

| 機能 | 内容 |
| --- | --- |
| 緊急地震速報（EEW） | Wolfx経由の予報・警報、予想震度とP波・S波の概算表示。アプリを閉じている間のEEWのWebプッシュ配信はありません |
| 防災チャット | 公開資料を参照した回答とGemma 4による説明・翻訳。[利用条件とデータの取り扱い](docs/warning-chat.md) |
| 過去の地震検索・USGS | 条件や地図の範囲で過去の地震を検索し、USGSの世界の地震情報を表示 |
| 現在地の推定気温 | 標高や周辺環境を考慮した推定値と、気象庁の推計気象分布への切り替え |
| 天気図の期間拡張・高層気象 | 過去7日分の天気図、高層観測のエマグラム、GFS地点モデル |
| スキー場レイヤー | 11月1日から5月31日まで、施設を選び気温・積雪深・風速のモデル値を確認 |

</details>

## データと利用上の注意

MeteoScopeは気象庁などの公開情報をもとにした非公式アプリです。通信や配信元の状況によって表示が遅れる場合があります。避難や安全に関わる判断では、気象庁や自治体の最新の発表を確認してください。

- [データの出典・加工・利用条件](DATA_SOURCES.md) · [画面画像の出典](docs/images/README.md)
- [利用規約](https://meteoscope.pages.dev/terms.html) · [プライバシーポリシー](https://meteoscope.pages.dev/privacy.html) · [サポート](https://meteoscope.pages.dev/support.html)
- [開発・保守](docs/maintenance.md) · [紹介バナー](public/social/meteoscope-x-banner.jpg)

### 謝辞

地震シミュレーションの計算コードと想定震源域の公開、およびMeteoScopeへの移植・利用許可に感謝します。[WE-Simulator（itachi-kun-itc）](https://itachi-kun-itc.github.io/WE-Simulator)

ボタンやスイッチの操作と、モーダルのガラス効果にGlisseのコードを利用しています。MITライセンスで公開したKelvin Zhang（0kzh）に感謝します。[Glisse](https://github.com/0kzh/glisse) · [MIT License](public/licenses/glisse.txt)
