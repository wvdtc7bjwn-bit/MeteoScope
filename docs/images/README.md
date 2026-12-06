# MeteoScopeの画面ギャラリー

## スマートフォンの横画面

2026年12月6日に、ローカルのMeteoScopeをスマートフォン相当のブラウザ設定（932 × 430 CSS px、タッチ操作、ダークモード）で撮影しました。画像は画面全体を1864 × 860 pxで収録しています。未ログインで位置情報はオフです。

| 画面 | 内容 |
| --- | --- |
| [雨雲レーダー](landscape/radar.jpg) | 西日本を拡大した12月6日13時05分の観測画像と、観測・予測の時間軸。 |
| [実況天気図](landscape/surface-chart.jpg) | 12月6日12時の日本付近の前線、等圧線、高気圧・低気圧。 |
| [ひまわりの全球表示](landscape/himawari-globe.jpg) | 12月6日14時のカラー再現画像。日本周辺からオーストラリアまでの雲を地球儀に表示。 |
| [天気分布予報](landscape/weather-distribution.jpg) | 12月6日12時の全国の天気分布。晴れ・曇り・雨などを地図上に色分け。 |
| [警報・注意報](landscape/warnings.jpg) | 撮影時点で警報・注意報が発表されている地域を表示。 |
| [令和6年能登半島地震](landscape/noto-earthquake.jpg) | 「過去の地震」で2024年1月1日16時10分の地震を選択。最大震度7、M7.6、深さ16kmと、能登半島周辺の観測点別震度を表示。 |
| [能登半島地震の津波情報](landscape/noto-tsunami.jpg) | 2024年1月1日の大津波警報などの発表区域と、輪島港の「1.2m以上」などの観測速報を再現。 |
| [アメダス](landscape/amedas.jpg) | 東京周辺の気温と、東京観測点の12月5日から6日までの気温グラフ。 |
| [週間天気予報](landscape/weekly-weather.jpg) | 東京地方の週間天気と最高・最低気温。 |
| [防災マップ](landscape/disaster-map.jpg) | 東京都千代田区を選んだ自治体ハザードマップの検索結果。 |

地震の画面には気象庁の震度データベースから取得した観測値を使用しています。[気象庁 令和6年能登半島地震の関連情報](https://www.jma.go.jp/jma/menu/20240101_noto_jishin.html)

津波の画面は、16時22分の発表区域と17時24分の主な観測点の速報値を、撮影用ブラウザで現在のMeteoScopeの地図に表示したものです。画像内に過去資料と明記しています。[気象庁の発表区域と観測状況](https://www.jma.go.jp/jma/press/2401/01a/kaisetsu202401011810.pdf#page=4)

## スマートフォンの縦画面と詳細グラフ

2026年12月6日のMeteoScopeの画面です。各画像の気象・地震情報は撮影時点のものです。

| 画面 | 掲載ファイル |
| --- | --- |
| 雨雲レーダー、天気分布、実況天気図 | [雨雲](screens/radar.jpg) · [天気分布](screens/weather-distribution.jpg) · [天気図](screens/surface-chart.jpg) |
| ひまわりの全球表示、雷 | [衛星](screens/himawari-globe.jpg) · [雷](screens/lightning.jpg) |
| アメダスの全国地図と東京の観測 | [全国地図](screens/amedas-map.jpg) · [地点選択](screens/amedas-station.jpg) · [詳細グラフ](screens/amedas-chart.jpg) |
| 警報・注意報とキキクル | [発表](screens/warnings.jpg) · [土砂キキクル](screens/kikikuru.jpg) · [早期注意情報](screens/early-warning.jpg) |
| 熊本県熊本地方の地震と九州の震央分布 | [震度分布](screens/earthquake-intensity.jpg) · [震央分布](screens/earthquake-epicenters.jpg) |

各画像は画面全体を使用しています。現在地を示すマーカー、地名、座標の表示がないことを確認し、JPEGのEXIF・IPTCなどの付加情報を除去しました。東京などの地名は観測点名、熊本県熊本地方は地震の震央地名です。

気象・観測・警報および地震の主な出典は気象庁です。ひまわりのトゥルーカラー再現画像は気象庁・NOAA/NESDIS・CSU/CIRAによります。地図や活断層の出典、利用条件、加工内容は[データ出典一覧](../../DATA_SOURCES.md)を参照してください。

## 2026年12月4日の画面例

以下は公開版のMeteoScopeで、未ログイン・位置情報オフの状態で撮影した画面です。

| ファイル | 表示サイズ | 内容 |
| --- | --- | --- |
| [radar-desktop.jpg](radar-desktop.jpg) | 1440 × 900 | ライトモードの雨雲レーダー（北海道・東北） |
| [earthquake-mobile.png](earthquake-mobile.png) | 430 × 932 | 熊本県熊本地方の地震（最大震度4） |
| [weekly-mobile.jpg](weekly-mobile.jpg) | 430 × 932 | 東京地方の週間天気予報 |

## 紹介バナー

[紹介バナー](../../public/social/meteoscope-x-banner.jpg)は1200 × 630pxです。MeteoScopeのロゴと12月4日の画面例を使い、[制作元のHTML](meteoscope-banner.html)を同じサイズで描画しています。アプリURLのOGP・Xカードで使用しています。
