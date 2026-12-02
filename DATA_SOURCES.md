# MeteoScope データソース台帳

最終確認日: 2026-07-24

この台帳は、Web版が直接または同梱ファイル経由で利用するデータ、地図、ライブラリの出所と再利用条件を追跡するためのものです。

## 確認済み

気象庁の[気象衛星ひまわり](https://www.jma.go.jp/bosai/map.html#contents=himawari)の公開JPEGタイルと時刻一覧をブラウザーから直接取得します。対象は可視、赤外、水蒸気、トゥルーカラー再現、雲頂強調の5種類です。全球は10分間隔、最大配信ズーム5、日本域は2分30秒間隔、最大配信ズーム6を使います。どちらも気象庁の時刻一覧に含まれる最古の時刻までさかのぼれます。MeteoScopeは地図上に透過して重ねます。[気象庁ホームページ利用規約](https://www.jma.go.jp/jma/kishou/info/coment.html)に従って出典を表示し、トゥルーカラー再現画像には[JMA・NOAA/NESDIS・CSU/CIRA](https://www.data.jma.go.jp/sat_info/himawari/TCR.html)を表示します。

地震シミュレーションには [WE-Simulator](https://github.com/itachi-kun-itc/WE-Simulator) の利用許可取得済みの計算コード・想定震源域近似を移植しています。観測点位置は既存の気象庁カタログ、P波・S波の走時は既存のJMA2001表です。地盤補正ありでは、WE-SimulatorがJ-SHIS V4の250mメッシュを1kmへ集約したモデルを、移植元の固定リビジョンから利用者のブラウザーが直接取得します。原データの同梱・再配布・D1保存は行いません。模擬震度は実観測値ではありません。[移植範囲と加工内容](docs/earthquake-simulation.md)

地盤補正の出典は防災科学技術研究所 [J-SHIS](https://www.j-shis.bosai.go.jp/)、若松・松岡(2020)「地形・地盤分類250mメッシュマップの更新」日本地震工学会誌 No.40, pp.24–27、Senna et al. (2013, 2019) ほかです。[ARV・AVSの定義と参考文献](https://www.j-shis.bosai.go.jp/api-sstruct-meshinfo)、[利用規約](https://www.j-shis.bosai.go.jp/agreement)、[移植元の集約処理](https://github.com/itachi-kun-itc/WE-Simulator/blob/3b0f37d830b1994bac9a69c9686a90bcc24477c1/scripts/build_ground_model.js)。表示には出典と「1kmメッシュ・欠測は補正なし」を明記します。

模擬EEWの海底検知点は、同じ固定リビジョンの `web/data/submarine_observation_points.geojson` をブラウザーが直接取得して使用します。S-net・DONET・N-netの位置情報を利用し、波形・稼働状況は取得しません。位置情報の一次資料は防災科研の[観測点情報](https://www.seafloor.bosai.go.jp/st_info/)、実運用の背景は気象庁の[DONET活用](https://www.jma.go.jp/jma/press/2503/03a/20250303_DONET.html)と[N-net活用](https://www.jma.go.jp/jma/press/2603/06b/20260306_N-net.html)を参照しています。実際の発表時刻を再現するデータとしては扱いません。

週間天気予報の天気アイコンは [ciscorn/jma-weather-images](https://github.com/ciscorn/jma-weather-images) の `output/*.png` を同梱しています。リポジトリ説明ではCC0とされています。天気コードに対応する画像をそのまま使用し、未対応コードは従来の表示に戻します。

| 対象 | 提供者・取得URL | 条件 | MeteoScopeでの加工 |
| --- | --- | --- | --- |
| 気象庁JSON・XML・CSV・タイル | 気象庁。`https://www.jma.go.jp/bosai/`、`https://www.data.jma.go.jp/developer/xml/`、`https://www.data.jma.go.jp/stats/` | [気象庁ホームページ利用規約](https://www.jma.go.jp/jma/kishou/info/coment.html)。政府標準利用規約2.0相当の公共データ利用規約第1.0版。出典表示と、編集・加工した場合の明示が必要。国が作成したような態様での公表は禁止。第三者権利がある素材は別途確認が必要。 | 区域照合、XML/JSON解析、地図重ね合わせ、配色変換、ランキング、時系列整理、通知状態の差分比較。アプリ内と規約ページに非公式・加工内容・公式情報確認を表示する。 |
| 日々の震源リスト・震央分布 | 気象庁。`https://www.data.jma.go.jp/eqev/data/daily_map/index.html`、日付別HTML | [気象庁ホームページ利用規約](https://www.jma.go.jp/jma/kishou/info/coment.html)。震源要素は暫定値であり、後日変更される場合がある。 | Workerが日付別HTMLを解析し、1日分を1つのJSON行としてD1へ最大731日（うるう年を含む24か月相当）保存。通常の公開時差に合わせてJSTの2日前を期待最新日とし、Workers FreeのCPU上限を超えないよう、初回補完は1分ごとに1日だけ取得する。直近8日、保存期間内の欠損、古い未取得日の順に補完し、731日を超えた場合だけ最古日を削除する。Web版は保持した日付を切り替え、地図には選択した1日分だけを深さ別に配色して表示する。規模・深さで絞り込み可能。1日5,000件または1.5 MBを超える日は安全のため保存しない。最終確認日: 2026-07-22。 |
| 気象庁防災情報XML（地震・津波） | [気象庁防災情報XML](https://xml.kishou.go.jp/) の地震火山フィード（`eqvol.xml`、`eqvol_l.xml`）とVXSE51/52/53・VTSE41/51/52電文。 | [気象庁ホームページについて](https://www.jma.go.jp/jma/kishou/info/coment.html)を確認。行政機関の公式アプリと誤認されない表示を行い、配信を保証しない。 | Web版がXMLフィードを取得し、履歴・震源・規模・深さ・最大震度・細分区域・観測点・津波警報等・沿岸／沖合観測をEventID単位で統合する。取得不能を「津波の心配なし」と判定せず、未確認として表示する。 |
| 気象庁 潮位観測情報 | [潮位観測情報](https://www.jma.go.jp/bosai/tidelevel/) の観測点一覧、最新時刻、日別実測潮位、年別天文潮位JSON。 | [気象庁ホームページ利用規約](https://www.jma.go.jp/jma/kishou/info/coment.html)。リアルタイム値は速報値で、機器障害や通信異常等による異常値を含む場合があるため、公式画面の注意事項を優先する。 | 地震タブに公式観測点を表示し、選択した地点の直近24時間を最大720点へ間引く。実測潮位と毎正時の天文潮位を時刻補間して要約バーのグラフに重ね、1・6・12・24時間を切り替える。津波情報の発表有無には依存しない。 |
| 気象庁 火山情報 | [噴火警報・噴火速報](https://www.jma.go.jp/bosai/volcano/) の全国現況JSON・火山一覧JSONと、気象庁防災情報XMLのVFVO50/51/52/53/54/55/56電文及び受信準備中のVFVO70電文。 | [気象庁ホームページについて](https://www.jma.go.jp/jma/kishou/info/coment.html)を確認。公式アプリと誤認されない表示を行い、避難・規制は自治体等の公式発表も確認するよう案内する。 | 全国の火山一覧と現在の警戒状況をコードで照合し、同一火山を1件に統合して警戒度順に表示する。地図記号は塗りつぶし三角形。選択火山に有効な降灰予報がある場合だけ、降灰と小さな噴石の予測範囲を地図へ重ね、要約バーの時刻スライダーで予測時間を手動選択する。直近XMLは関連発表として併記し、取得不能を平常とみなさない。2026年11月18日の公式コード表・サンプルに基づき新旧の火山灰予報と全国火山灰警報の受信を準備し、新表示は運用開始日時が未設定の間は無効とする。詳細は `docs/volcanic-ash-rollout.md` を参照。 |
| ECMWF IFS ENS・IFS HRES・AIFS ENS・AIFS Single 熱帯低気圧進路 | [ECMWF Open Data](https://www.ecmwf.int/en/forecasts/datasets/open-data) の各モデルの熱帯低気圧進路BUFR。AIFSについては[AIFS Machine Learning data](https://www.ecmwf.int/en/forecasts/datasets/aifs-machine-learning-data)も参照する。 | [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)。[ECMWF Standard Licence](https://apps.ecmwf.int/datasets/licences/general/)に従い「© European Centre for Medium-Range Weather Forecasts (ECMWF), Source: www.ecmwf.int」を表示し、加工済みであることを明示する。ECMWFはデータの誤り・欠落や利用結果を保証しない。 | GitHub Actionsが6時間ごとにIFS ENS、IFS HRES、AIFS ENS、AIFS SingleのBUFRを個別取得し、ecCodesで座標・予報時間・中心気圧・最大風速をモデル別JSONへ変換する。要約バーの「各国予想」内で各モデルを個別にオン／オフし、複数モデルを地図へ重ねる。アンサンブル系の熱帯擾乱は20本以上のメンバーが支持する上位12候補だけを「発達候補」として区別する。決定論モデルは1本の参考進路として表示する。各国予想は数値予報の参考情報であり、発生確率や気象庁の公式な台風進路予報ではない。 |
| NOAA/NCEP GEFS 熱帯低気圧進路・GEFSアンサンブル平均 | [NCEP ensemble tracker](https://nomads.ncep.noaa.gov/pub/data/nccf/com/ens_tracker/prod/) のGEFS TIGGE XML進路とgenesis確率製品。 | [NOAA Global Ensemble Forecast System Open Data](https://registry.opendata.aws/noaa-gefs/) は公開利用可能。NOAA/NCEPを出典表示し、加工済みであること、NOAAによる推奨・提携を意味しないことを明示する。[NWS Disclaimer](https://www.weather.gov/disclaimer)も参照する。 | GitHub Actionsが6時間ごとに最新の運用サイクルを探索し、31メンバーの進路と発生確率20%以上の候補をJSONへ変換する。Web版は同じ予報時刻の有効メンバー位置を経度の循環平均に対応して平均化し、GEFS平均を別レイヤーとして生成する。要約バーの「各国予想」内でGEFSメンバーとGEFS平均を独立してオン／オフできる。発生確率はNCEP tracker製品の値であり、台風発生の確定情報や気象庁の公式予報ではない。 |
| `jma-tsunami-forecast-areas.geojson` | 気象庁「[予報区等GISデータの一覧](https://www.data.jma.go.jp/developer/gis.html)」の津波予報区。取得元は`20240520_AreaTsunami_GIS.zip`。2026-07-15取得時の原ZIP SHA-256は`735e2ed36befa8d9511f01e6a0e503e01e7824b5125a71326f3f623d808a7eb9`。 | 気象庁ホームページ利用規約。元データはJGD2011で、同ページ記載の国土地理院承認番号・出典も引き継いで表示する。 | Mapshaperで`-clean -simplify 2% keep-shapes -filter 'code != "0"' -filter-fields code,name -o format=geojson precision=0.0001`を適用し、帰属未定4線を除いた66予報区の線形GeoJSONへ変換。生成物SHA-256は`e8c53fe6e3d4069e9caacf3570a9f8e0d02492674071343f401bf0ffdb658373`。電文の予報区コードと照合して地図上の海岸線を配色する。 |
| `jma-tsunami-observation-stations.json` | 気象庁「[津波データ](https://www.data.jma.go.jp/eqev/data/bulletin/tsunami.html)」の潮位観測点リスト`stat_j.txt`。沿岸の検潮所・津波観測計と沖合のGNSS波浪計・海底津波計等を含む。 | 気象庁ホームページ利用規約。観測点コード、名称、表示用座標、所属機関、津波予報区コードを利用する。 | `scripts/update-jma-tsunami-observation-stations.mjs`がShift_JIS資料を読み込み、重複コードは現行一覧側に先に現れる行を採用し、緯度経度を十進度へ変換する。VTSE51/52電文の観測点コードを優先して照合し、コードがない場合だけ重複のない完全一致地点名を使用する。座標を推測補完しない。 |
| `jma-weather-warning-municipalities.geojson` | 気象庁「[予報区等GISデータの一覧](https://www.data.jma.go.jp/developer/gis.html)」が公式配布する市町村等（気象警報等）。2026-07-14に同庁の最新`area.json`と照合し、現行`class20s`の1,805区域コードをすべて含むことを確認した。 | 気象庁ホームページ利用規約。元データはJGD2011で、気象庁ページ記載の国土地理院承認番号・出典も引き継いで表示する。 | ShapefileからGeoJSONへ変換し、警報区域コード・名称をアプリ用プロパティへ整理。現ファイルを作った配布ZIPの版、取得日、原ZIPのハッシュ、変換コマンドは未記録のため、提供元・利用条件とは別の再現性課題として次回更新時に生成工程へ取り込む。 |
| `earthquake-areas.geojson` | 気象庁「[予報区等GISデータの一覧](https://www.data.jma.go.jp/developer/gis.html)」が公式配布する地震情報／細分区域。提供元と適用される利用条件は確認済み。 | 気象庁ホームページ利用規約。元データはJGD2011で、気象庁ページ記載の国土地理院承認番号・出典も引き継いで表示する。 | ShapefileからGeoJSONへ変換し、地震区域コード・名称と表示用属性を付加。現ファイルを作った配布ZIPの版、取得日、原ZIPのハッシュ、変換コマンドは未記録のため、提供元・利用条件とは別の再現性課題として次回更新時に生成工程へ取り込む。 |
| `japan-prefectures.geojson` | 気象庁「[予報区等GISデータの一覧](https://www.data.jma.go.jp/developer/gis.html)」の地震情報／都道府県等。取得元は`20190125_AreaInformationPrefectureEarthquake_GIS.zip`。2026-07-14取得時のSHA-256は`5f36a66e2a2bbdc2eb04d4c7be0dc9d710903040d4b721716a0b1368d80da235`。 | 気象庁ホームページ利用規約。元データはJGD2011で、気象庁ページ記載の国土地理院承認番号・出典も引き継いで表示する。 | `scripts/update-jma-static-data.mjs`がShapefileをMapshaperでトポロジーを保ちながら2%へ簡略化し、47都道府県のコード・名称を検証してGeoJSONへ変換する。 |
| `jma-intensity-stations.json` | 気象庁「[震度観測点](https://www.data.jma.go.jp/eqev/data/intens-st/)」の[公開観測点JSON](https://www.data.jma.go.jp/eqev/data/intens-st/stations.json)と、[防災情報XML技術資料](https://xml.kishou.go.jp/tec_material.html)の2026-07-07版個別コード表（表24、4,360コード）を使用する。公開観測点JSONは4,368地点、SHA-256は`44a5add85563edbc87c3572bfe246a4837fb02c2803723ba8aabdcd89ebdbed6`。気象庁、地方公共団体、防災科研の観測点を含む。 | 気象庁ホームページ利用規約。観測点のコード、名称、表示用座標、都道府県コード、所属区分を利用する。 | `scripts/update-jma-static-data.mjs`が両資料を検証し、正規化した地点名が完全一致する4,326地点だけにコードを付与する。地点名が更新中などでコードと座標を安全に結合できない地点は、市町村内の別観測点へ推測置換せず未プロットにする。公式コード参照は`scripts/data/jma-intensity-station-codes-20260707.json`へ版固定し、Web版で使用する。 |
| 地理院タイル（標準地図） | 国土地理院。`https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png` | [地理院タイル利用規約](https://maps.gsi.go.jp/help/termsofuse.html)および[地理院タイル一覧](https://maps.gsi.go.jp/development/ichiran.html)。出典「国土地理院」を表示し、該当する基本測量成果の利用条件を守る。 | `public/map-style.json`の背景地図として表示。データ自体の改変はせず、気象情報を上に重ねる。 |
| MapLibre GL JS | MapLibre。[GitHub](https://github.com/maplibre/maplibre-gl-js)、npm `maplibre-gl` | BSD 3-Clause。配布物に著作権表示・条件・免責を保持する。 | Web地図描画ライブラリとして利用。 |
| `demotiles.maplibre.org` | MapLibre [demo tiles repository](https://github.com/maplibre/demotiles) | リポジトリはBSD 3-Clauseだが、READMEはデモ・hello world・CI向けのサービスと説明しており、本番SLAや恒久利用を保証していない。 | Webの文字グリフURLに残存するため、一般公開前の未解決事項。 |

## 外部GISレイヤー

### スキー場

- OpenSkiData の Ski areas の2026年12月2日版から、日本の滑走施設のうち、データ上で稼働扱いかつ名称のある519施設を抽出した。代表点と名称を掲載し、日本語名が併記されている場合は優先する。[OpenSkiData の配布ページ](https://openskidata.org/#downloads)
- 出典は OpenSkiData / OpenSkiMap.org、© OpenStreetMap contributors、Skimap.org、Who’s On First、© Mapterhorn。加工データは Open Database License 1.0 で配布する。[利用規約とクレジット](https://openskidata.org/#license) [スキー場 GeoJSON](public/data/ski-resorts-japan.geojson) [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)
- Open-Meteo が配信する ECMWF IFS 0.25°、NOAA GFS、DWD ICON Global を使用する。選択した施設の代表点で最寄りの格子点を取得し、APIの標高補正を無効化する。提供元で1時間間隔にそろえられた時系列から72時間以内の6時間刻みの値を抽出し、時刻は日本時間、積雪深はcmで表示する。横軸のアイコンは、同じ格子点と時刻の天気コードと昼夜の区分に対応する。[Open-Meteo Forecast API](https://open-meteo.com/en/docs)
- Open-Meteo のデータライセンスは CC BY 4.0。無料APIは非商用に限り、1日1万件未満、1時間5千件未満、1分600件未満。スキー場とモデルを選択したときだけ取得し、同じリクエストの結果を15分間再利用する。APIに送信する座標はスキー場の代表点。[データライセンス](https://open-meteo.com/en/license) [利用規約](https://open-meteo.com/en/terms)
- 画面には配信元とモデル名、格子点の位置、誤差に関する説明を表示する。[気象庁の格子点値に関する案内](https://www.jma.go.jp/jma/kishou/minkan/q_a_m.html)

### 世界の陸地・国境

- 原典はNatural Earth 1:10m Admin 0 Countries v5.1.1（[配布元](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/)、[パブリックドメインの利用条件](https://www.naturalearthdata.com/about/terms-of-use/)）。既存の`worldCountriesGeoJson.js`の座標・属性をそのまま使用する。
- 地図では日本の陸地と重複する北方領土の4ポリゴンを既存の処理で除外し、日本の形状は従来どおり気象庁由来の市区町村データで表示する。
- `worldTiles.worker.js`が既存の圧縮データを端末内で展開し、表示範囲ごとのベクトルタイルを生成する。座標の追加丸め・簡略化は行わず、従来の地図ライブラリと同じextent・buffer・tolerance・最大ズームを使用する。画面側へ全世界の座標を転送しない。
- 日本の背景タイルには最大4MiBのメモリーキャッシュを設ける。移動停止後の先読みは隣接範囲・最大6枚・同時2件に制限し、操作開始や画面非表示で中断する。省データ設定・2G相当の回線では先読みしない。観測情報の時刻やキャッシュ方針は変更しない。

### J-SHIS 主要活断層帯

- 提供者: 国立研究開発法人 防災科学技術研究所。仕様は[J-SHIS Web API 主要活断層帯](https://www.j-shis.bosai.go.jp/api-vectortile-majorfault)を参照する。
- 使用URL: `https://www.j-shis.bosai.go.jp/map/xyz/major_fault/Y2022/MAX/{z}/{x}/{y}.mvt?lang=ja`。2022年版の最大ケースを、地震タブのズーム4以上11未満でJ-SHISから直接取得する。MVTはリポジトリへ同梱・再配布しない。
- 利用条件: [J-SHIS利用規約](https://www.j-shis.bosai.go.jp/agreement)。画面内に「主要活断層帯: J-SHIS（防災科研）」を表示する。
- 加工内容: `major_fault`レイヤーの面形状をMeteoScopeの配色で重ね、クリック時に`LTENAME`、`MAG`、`MAX_T30P`から断層帯名、想定規模、最大ケースの30年確率を表示する。負の`MAG`はAPI仕様に従い絶対値をモーメントマグニチュード（Mw）として表示する。

### USGS プレート境界

- 提供者: U.S. Geological Survey（USGS）。[USGS Tectonic Plate Boundaries MapServer](https://earthquake.usgs.gov/arcgis/rest/services/eq/map_plateboundaries/MapServer)の`Plates`レイヤーを使用する。
- 原典: サービスの著作権欄に、USGS Seismicity of the Earth Map Series、Bird, P. (2003)「An updated digital model of plate boundaries」([DOI](https://doi.org/10.1029/2001GC000252))、DeMets et al. (2010) が記載されている。
- 利用条件: USGS作成のデータ・情報は、別記がない限り米国内でパブリックドメインで、USGSは出典表示を求めている。[USGSの著作権案内](https://www.usgs.gov/faqs/are-usgs-reportspublications-copyrighted)を参照する。第三者由来部分を含む可能性を考慮し、USGSとBird (2003) の両方を表示する。USGSロゴは使用しない。
- 取得・加工: 2026-07-19にWGS84の範囲`118,15,160,55`と交差するフィーチャをGeoJSONで取得し、`public/data/usgs-plate-boundaries-japan.geojson`へ静的保存した。19形状、15,027 bytes、SHA-256 `ddbe6c7e2c0911bfbe42a5facd5e61b510bb86a9e186627f772c36bd7c626c25`。`NAME`と`LABEL`だけを保持し、収束境界、横ずれ境界、その他をMeteoScopeが配色・線種変換して表示する。利用者ごとのUSGS APIアクセスやD1保存は行わない。
- 注意: 境界はBird (2003)の全球概略モデルであり、詳細な断層位置、境界幅、地点別の危険度を示すものではない。日本周辺のプレート区分には複数の学説・細分モデルがあるため、表示名と線位置を唯一の確定情報として扱わない。

### USGS Slab2 プレート面・等深線

- 提供者: U.S. Geological Survey（USGS）。[Slab2: A Comprehensive Subduction Zone Geometry Model](https://www.usgs.gov/data/slab2-a-comprehensive-subduction-zone-geometry-model)（[ScienceBase item / DOI 10.5066/F7PV6JNV](https://doi.org/10.5066/F7PV6JNV)）を使用する。
- 利用条件: USGSのScienceBase配布ページでCC0として公開されている。画面内に「プレート面・等深線: USGS Slab2」を表示する。USGSロゴは使用しない。
- 取得・加工: 2026-07-19に公式`Slab2_depth.kmz`を取得し、Kuril、Izu-Bonin、Ryukyuの深度コンターを抽出した。範囲`118,15,160,55`で切り出し、表示負荷を抑えるため0.012度の許容値で線形状を簡略化した。KurilとIzu-Boninの地域モデル境界（北緯35度）ではKuril側を基準にIzu-Bonin側を、Izu-Bonin内部の分割境界（北緯約27度）では南側を基準に北側を、同じ深さの端点間が12km以内の場合に限って一致させ、表示上の空白を解消している。12kmを超える線は誤接続を避けるため調整しない。新たな補間線は追加せず、20km間隔・深さ20〜660kmの117形状を`public/data/usgs-slab2-depth-contours-japan.geojson`へ静的保存した。75,881 bytes、SHA-256 `d90214969b6fa4a4411d244694c0d337d073ba080c32b03edc66d47821a3d0f9`。
- 面データ: USGS Tectonic Plate Boundariesの収束境界を0km側の端として、同一地域内の隣接する等深線間を三角形へ分割した。全深度帯で端点から端点まで到達できる最小距離の三角形経路を計算し、線全体を隙間なく覆う。端点まで安全に到達できない場合だけ、両線の最接近点から根拠のある範囲を形状追跡する。同一地域・同一深度・同一プレートで端点間1km以内の区間は先に1本へ結合し、区間境界で三角形の隙間や重なりが見えないようにする。線のペア判定は双方の最近傍距離のうち良い側の中央値を用い、真に分離した枝も重なる範囲だけ親線へ対応させる。等深線の分岐・合流は最寄りの線だけを再利用し、深度差40km以内、通常の線対応距離180km以内、0km境界との対応距離520km以内の条件を維持する。各頂点間の許容距離は浅部220kmのまま、平均深度100kmから段階的に広げ、500km以深では最大320kmとする。地域間や根拠のない遠距離は接続せず空白を残す。106帯・9,766三角形を`public/data/usgs-slab2-surface-japan.geojson`へ静的保存した。1,023,194 bytes、SHA-256 `7bcf026d7309cf1bf47cb02ff8ba2074ec8a562b7229fd312efe8704f3d1f294`。Web版は深さを3倍に強調した3D面として表示する。利用者ごとのUSGS APIアクセス、Worker処理、D1保存は行わない。
- 表示: 深さ属性を連続補間し、浅い側を赤、深い側を青のグラデーションで配色する。地震タブでのみ表示し、プレート境界とは独立してオン／オフできる。
- 注意: Slab2は観測・解析に基づく0.05度格子のモデルで、等深線は沈み込むスラブ上面の推定深度を表す。地点ごとの地下構造や地震危険度を確定するものではなく、後日のモデル更新で変わる場合がある。

### ArcGIS 指定河川洪水予報河川

- 使用URL: `https://services.arcgis.com/wlVTGRSYTzAbjjiC/ArcGIS/rest/services/flood_risk_all/FeatureServer/0/query`
- ArcGISレイヤー名: 「指定河川洪水予報河川」
- Service Item ID: [`dd9f222b9b61428abd2d26414c10928f`](https://www.arcgis.com/home/item.html?id=dd9f222b9b61428abd2d26414c10928f&sublayer=0)
- 所有者: ArcGIS Onlineの`Esri_JP_Content`。アイテムのクレジットは「ESRIジャパン株式会社, 気象庁」。
- 原典: 気象業務支援センターが公開する流路データ（2024年6月5日差替）と河川番号・河川名対応表、気象庁防災情報XMLの個別コード表。ESRIジャパンが名称情報を結合している。
- 利用条件: 親アイテムの`licenseInfo`に「このデータは無料で利用できます」と明記されている。コンテンツは予告なく変更・削除・移転される場合があり、利用による損害は保証されない。流路データは[気象庁 技術情報第489号](https://www.data.jma.go.jp/add/suishin/jyouhou/pdf/489.pdf)の留意事項にも従う。
- レイヤーREST定義の`copyrightText`と`description`は空欄だが、利用条件と原典は親のArcGISアイテムに登録されている。レイヤー単体の空欄だけを根拠に「未確認」とは扱わない。
- MeteoScopeではGeoJSONとして取得し、気象庁XMLの予報区域コードと照合して配色・発表情報を付加する。画面内に「河川形状: ESRIジャパン株式会社・気象庁」と加工表示である旨を明示する。
- ArcGIS Onlineの公開サービスであり、永続提供や可用性は保証されない。商用化、データの再配布、サービスへの高頻度アクセスを行う場合は、個別アイテム条件に加えてEsriの最新規約を再確認し、必要に応じてESRIジャパンへ確認する。

## 地図配信の公開前条件

- WebはMapLibreの文字グリフを`demotiles.maplibre.org`から取得している。一般公開前に、使用フォントの再配布ライセンスを確認したうえでグリフを自前配信するか、外部グリフを必要としないレイヤー構成へ変更する。
- APIキーや配信サービスの秘密情報は、ソース、地図スタイル、Git履歴へ保存しない。
- 外部URLの可用性は保証されない。取得失敗時は古い情報を最新として扱わず、取得状態を表示する。

## 更新手順

都道府県境界と震度観測点は`npm run data:update:jma`で更新する。データの追加・差し替え時は、提供者、一次取得URL、取得日、ライセンスURL、原ファイルの版またはハッシュ、加工スクリプト、アプリ内表示箇所をこの台帳へ追記する。根拠を確認できない場合は「確認済み」と記載しない。


### 気象研究所のプレート形状（地震タブの等深線）

出典：弘瀬冬樹「プレート形状の数値データ」（気象庁気象研究所、https://www.mri-jma.go.jp/Dep/sei/fhirose/plate/PlateData.html）を加工。元データは研究地域ごとに異なる研究成果を組み合わせたものであり、出典論文は同ページの「引用文献」を参照。太平洋プレートは格子の隣接点を線形補間して等深線を作成した近似で、元ページの GMT による補間とは一致しない。フィリピン海プレートは提供された等深線座標を変換した。気象研究所の等深線は平面表示のみとし、立体面は生成しない。範囲外は外挿していない。

最近の地震で震源の周囲に表示する点線枠は、公表座標の小数桁に対応する丸め幅です（各軸の半幅は `0.5 × 10^-桁数` 度）。実際の震源決定誤差や信頼区間を示しません。座標と桁数は同じ報告から取得し、精度不明の場合は表示しません。[EQMonitorの座標精度矩形](https://github.com/YumNumm/EQMonitor/blob/2faa0f93ad3eb0c1a1368d53c34ca3f5f0d4b36f/app/lib/core/util/map/hypocenter_error_range_util.dart)および[描画方法](https://github.com/YumNumm/EQMonitor/blob/2faa0f93ad3eb0c1a1368d53c34ca3f5f0d4b36f/app/lib/feature/earthquake_history/ui/layer/earthquake_history_hypocenter_error_layer.dart)を参考に、MeteoScopeの既存地図へ独立実装しています。拡大時（ズーム8以上）のみ表示します。
