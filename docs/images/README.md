# READMEの画面画像

## スマートフォンの画面例

2026年12月6日のMeteoScopeの画面です。各画像の気象・地震情報は撮影時点のものです。

| 画面 | 掲載ファイル |
| --- | --- |
| 雨雲レーダー、天気分布、実況天気図 | [雨雲](screens/radar.jpg) · [天気分布](screens/weather-distribution.jpg) · [天気図](screens/surface-chart.jpg) |
| ひまわりの全球表示、雷 | [衛星](screens/himawari-globe.jpg) · [雷](screens/lightning.jpg) |
| アメダスの全国地図と東京の観測 | [全国地図](screens/amedas-map.jpg) · [地点選択](screens/amedas-station.jpg) · [詳細グラフ](screens/amedas-chart.jpg) |
| 警報・注意報とキキクル | [発表](screens/warnings.jpg) · [土砂キキクル](screens/kikikuru.jpg) · [早期注意情報](screens/early-warning.jpg) |
| 台風の海外モデル | [モデル比較](screens/typhoon-models.jpg) |
| 熊本県熊本地方の地震と九州の震央分布 | [震度分布](screens/earthquake-intensity.jpg) · [震央分布](screens/earthquake-epicenters.jpg) |

14枚とも画面の全体を使用しています。現在地を示すマーカー、地名、座標の表示がないことを確認し、JPEGのEXIF・IPTCなどの付加情報を除去しました。東京などの地名は観測点名、熊本県熊本地方は地震の震央地名です。

気象・観測・警報および地震の主な出典は気象庁です。ひまわりのトゥルーカラー再現画像は気象庁・NOAA/NESDIS・CSU/CIRAによります。台風の海外モデルの資料はECMWFおよびNOAA/NCEPのデータを加工して表示しています。地図や活断層の出典、利用条件、加工内容は[データ出典一覧](../../DATA_SOURCES.md)を参照してください。

## 2026年12月4日の画面例

以下は公開版のMeteoScopeで、未ログイン・位置情報オフの状態で撮影した画面です。

| ファイル | 表示サイズ | 内容 |
| --- | --- | --- |
| [radar-desktop.jpg](radar-desktop.jpg) | 1440 × 900 | ライトモードの雨雲レーダー（北海道・東北） |
| [earthquake-mobile.png](earthquake-mobile.png) | 430 × 932 | 熊本県熊本地方の地震（最大震度4） |
| [weekly-mobile.jpg](weekly-mobile.jpg) | 430 × 932 | 東京地方の週間天気予報 |

## 紹介バナー

[紹介バナー](../../public/social/meteoscope-x-banner.jpg)は1200 × 630pxです。MeteoScopeのロゴと12月4日の画面例を使い、[制作元のHTML](meteoscope-banner.html)を同じサイズで描画しています。アプリURLのOGP・Xカードで使用しています。
