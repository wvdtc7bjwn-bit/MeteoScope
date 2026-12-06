# MeteoScopeの画面ギャラリー

## スマートフォンの横画面

2026年12月6日に、MeteoScopeの標準の背景設定とダークモードで撮影しました。スマートフォンの横画面を収録しており、画像サイズは1864 × 860 pxまたは2796 × 1290 pxです。位置情報はオフです。

| 画面 | 内容 |
| --- | --- |
| [雨雲レーダー](landscape/radar.jpg) | 西日本を拡大した観測画像と、観測・予測の時間軸。 |
| [実況天気図](landscape/surface-chart.png) | 起動時の地図位置で、日本付近の前線、等圧線、高気圧・低気圧を最新の実況から表示。 |
| [ひまわりの全球表示](landscape/himawari-globe.jpg) | ひまわりのカラー再現画像を地球儀に表示。 |
| [天気分布予報](landscape/weather-distribution.png) | 起動時の地図位置で、撮影時刻に最も近い予報の晴れ・曇り・雨などを色分け。 |
| [警報・注意報](landscape/warnings.png) | 九州周辺の警報・注意報の発表地域を色分け。 |
| [過去の地震と各地の震度](landscape/earthquake-intensity.png) | 震源と細分区域ごとの最大震度を地図に表示。要約パネルで最大震度や長周期地震動の最大階級を確認できます。 |
| [津波の警報と観測](landscape/tsunami-observations.jpg) | 日本海側の警報区分で色分けした海岸線と、複数の観測点の津波の高さを表示。 |
| [アメダス](landscape/amedas.jpg) | 東京周辺の気温と、東京観測点の気温グラフ。 |
| [週間天気予報](landscape/weekly-weather.jpg) | 東京地方の週間天気と最高・最低気温。 |
| [防災マップ](landscape/disaster-map.jpg) | 東京都千代田区を選んだ自治体ハザードマップの検索結果。 |

地震の画面には気象庁の震度データベースから取得した観測値を使用しています。[気象庁の震度データベース](https://www.data.jma.go.jp/eqdb/data/shindo/)

津波の画面は、過去の発表区域と観測速報をMeteoScopeの地図で再現したものです。画像内に過去資料と明記しています。[気象庁の発表区域と観測状況](https://www.jma.go.jp/jma/press/2401/01a/kaisetsu202401011810.pdf#page=4)

## スマートフォンの縦画面と詳細グラフ

スマートフォン相当の430 × 932 CSS pxで撮影しました。観測時刻や地震の発生時刻は画面内に表示しています。

| 画面 | 掲載ファイル |
| --- | --- |
| 雨雲レーダー、天気分布、実況天気図 | [雨雲](screens/radar.jpg) · [天気分布](screens/weather-distribution.jpg) · [天気図](screens/surface-chart.jpg) |
| ひまわりの全球表示、雷 | [衛星](screens/himawari-globe.jpg) · [雷](screens/lightning.jpg) |
| アメダスの全国地図と東京の観測 | [全国地図](screens/amedas-map.jpg) · [地点選択](screens/amedas-station.jpg) · [詳細グラフ](screens/amedas-chart.jpg) |
| 警報・注意報とキキクル | [発表](screens/warnings.jpg) · [土砂キキクル](screens/kikikuru.jpg) · [早期注意情報](screens/early-warning.jpg) |
| 地震の震度分布と震央分布 | [震度分布](screens/earthquake-intensity.jpg) · [震央分布](screens/earthquake-epicenters.jpg) |
| 週間天気予報 | [週間天気予報](screens/weekly-weather.jpg) |

各画像は画面全体を使用しています。地名は、公開データに含まれる観測点名や震央地名です。

気象・観測・警報および地震の主な出典は気象庁です。ひまわりのトゥルーカラー再現画像は気象庁・NOAA/NESDIS・CSU/CIRAによります。地図や活断層の出典、利用条件、加工内容は[データ出典一覧](../../DATA_SOURCES.md)を参照してください。

## PC画面

[ライトモードの雨雲レーダー](radar-desktop.jpg)は1440 × 900 pxで、位置情報をオフにして撮影しました。

## 紹介バナー

[紹介バナー](../../public/social/meteoscope-x-banner.jpg)は1200 × 630 pxです。MeteoScopeのロゴと雨雲・震度分布の画面を使い、[制作元のHTML](meteoscope-banner.html)を同じサイズで描画しています。アプリURLのOGP・Xカードで使用しています。
