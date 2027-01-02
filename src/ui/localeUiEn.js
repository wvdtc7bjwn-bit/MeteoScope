// Reviewed application copy. Exact messages are translated as units so safety
// notices do not become a mixture of translated words and Japanese grammar.
export const UI_EN_ENTRIES = `
解析積雪深|Analyzed snow depth
解析積雪深を取得できませんでした。|Unable to load analyzed snow depth.
解析積雪深を読み込み中…|Loading analyzed snow depth…
震源近傍の地震の検索|Search earthquakes near a hypocenter
データ接続状況|Data connections
気象庁 地震臨時情報|JMA special earthquake information
使い方・接続状況・更新履歴|Guide, connections and updates
使い方や接続状況、更新履歴を確認できます。|View the guide, connection status and updates.
P2P・Wolfx の通信方式と接続状態|P2P and Wolfx transport and connection status
P2P 地震情報|P2P earthquakes
Wolfx 地震情報|Wolfx earthquakes
Wolfx 津波観測|Wolfx tsunami observations
Wolfx 地震・津波情報|Wolfx earthquakes and tsunamis
Wolfx 地震・津波・緊急地震速報|Wolfx earthquakes, tsunamis and early warnings
WebSocket（共通）|WebSocket (shared)
HTTP 地震補完|HTTP earthquake fallback
HTTP 緊急地震速報補完|HTTP early warning fallback
HTTP 津波補完|HTTP tsunami fallback
Wolfx 緊急地震速報|Wolfx earthquake early warnings
HTTP 履歴取得|HTTP history
HTTP 補完|HTTP fallback
停止中|Stopped
接続済み|Connected
接続失敗|Connection failed
利用不可|Unavailable
切断|Disconnected
状態不明|Unknown status
HTTP は直近の取得結果です。緊急地震速報はアーリーアクセス設定に応じて動作します。|HTTP shows the latest request result. Early warnings depend on the early access setting.
防災科研（J-SHIS）|NIED (J-SHIS)
長押しして滑らせて選択|Hold and slide to select
滑らせて離す|Slide and release
気象庁（震央分布）|JMA (Epicenter Distribution)
活断層（気象庁・MeteoScope加工）|Active faults (JMA, processed by MeteoScope)
活断層（産総研・MeteoScope加工）|Active faults (GSJ, processed by MeteoScope)
主要活断層帯（J-SHIS）|Major active fault zones (J-SHIS)
表示と操作|Display and controls
地震|Earthquakes
AMeDAS|AMeDAS
地域・アカウント|Areas and account
ヘルプ・情報|Help and information
外観・言語|Appearance and language
テーマ・言語・アーリーアクセス|Theme, language and early access
アプリの外観、表示言語、アーリーアクセスを設定します。|Set the app appearance, display language and early access.
起動・メニュー|Startup and menus
初期画面・ボタン・機能メニュー|Initial screen, buttons and feature menu
起動時の画面と、よく使う機能の配置を設定します。|Choose the startup screen and arrange frequently used features.
地図の表示|Map display
情報量・地形・データの配色|Detail level, terrain and data colors
地図の情報量、配色、地形の見え方を設定します。|Set map detail, colors and terrain appearance.
自動フォーカス・傾き・移動速度|Auto focus, tilt and movement speed
地震や津波の自動フォーカスと地図移動を設定します。|Configure earthquake and tsunami auto focus and map movement.
ログイン状態と登録情報|Sign-in status and account details
ヘルプ|Help
使い方を確認し、ご意見の送信や更新履歴の確認ができます。|Read the guide, send feedback and view updates.
© 無断転載禁止|© Reproduction prohibited without permission
データの出典|Data sources
出典・利用条件|Sources and terms
情報出典・規約・ライセンス|Sources, terms and licenses
データの出典、利用条件、プライバシーとライセンスを確認できます。|View data sources, terms, privacy and licenses.
現在地の地域は特定できました。警報情報を取得できませんでした。|The local area is known, but warning information could not be loaded.
現在地の座標は取得済みです。地域情報を取得できませんでした。|Location coordinates are available, but regional information could not be loaded.
地域情報を取得できません|Regional information is unavailable
地域情報を取得中|Loading regional information
独自推定の信頼度が低い場合は気象庁の推計気象分布へ自動切り替え · アーリーアクセス|Automatically use JMA estimated weather distribution when local estimate reliability is low · Early access
独自推定とAUTOはアーリーアクセス限定です。選択するときに利用規約を表示します。|MeteoScope estimates and AUTO require early access. Terms are shown when you select either option.
観測グラフ・推定気温|Observation charts and local temperature
観測グラフ・気温の表示元|Observation charts and temperature source
観測グラフと、要約パネルに表示する気温の取得元を設定します。|Configure observation charts and the summary panel's temperature source.
要約パネルの気温|Summary panel temperature
要約パネルの気温の表示元|Summary panel temperature source
最寄り観測点の実測値|Nearest station observation
現在地に近いAMeDAS観測点|An AMeDAS station near your location
MeteoScope独自推定|MeteoScope estimate
現在地の標高・周辺環境を考慮 · アーリーアクセス|Local elevation and environment · early access
気象庁の推計気象分布|JMA estimated weather distribution
現在地を含む約1km格子の気温区分|Temperature category for your approx. 1 km mesh
位置情報を使います。気象庁の気温は公開表示用データの1℃区分で表示し、詳細でデータの対象時刻を確認できます。取得できない場合は「—」と表示します。湿度・風・降水量と観測グラフはこれまでどおりです。|Location is required. JMA temperature uses public display categories of 1°C; analysis time is available in details. Unavailable data shows “—”. Humidity, wind, precipitation and observation charts keep their existing sources.
独自推定はアーリーアクセス限定です。選択するときに利用規約を表示します。|The MeteoScope estimate requires early access. Terms are shown when you select it.
独自推定の利用規約・出典|MeteoScope estimate terms and sources
観測グラフの表示と、現在地の推定気温を設定します。|Configure observation charts and estimated local temperature.
現在地の推定気温|Estimated local temperature
現在地の気象情報|Local weather
アーリーアクセス限定・初期設定はOFF。位置情報を使って気温を独自に推定します。オンにするときに利用規約を表示します。|Early access only; off by default. Estimate temperature using your location. Terms are shown when enabling this feature.
利用規約・出典を確認|Review terms and sources
MeteoScopeデジタルカード|MeteoScope digital card
アカウント固有ID|Account unique ID
プレビュー|Preview
参照資料|Reference sources
保存機能がサーバーにまだ反映されていないため、変更は保存されていません。|Your changes have not been saved because profile saving is not yet available on the server.
表示名|Display name
表示名はランキングと投稿に表示されます。当日の合計得点・達成日はランキングで公開されます。|Your display name appears in rankings and posts. Your daily total score and completion date are public in rankings.
2〜20文字。表示名はランキングと投稿に表示されます。|2–20 characters. Your display name appears in rankings and posts.
アカウントのアイコン|Account picture
画像を選択|Choose image
端末の傾きに連動|Follow device tilt
傾きの利用が許可されませんでした。指でなぞって光を動かせます。|Device motion permission was not granted. Move your finger across the card to shift the light.
端末の傾きを利用できません。指でなぞって光を動かせます。|Device tilt is unavailable. Move your finger across the card to shift the light.
アイコン画像を選択|Choose an account picture
画像を削除|Remove image
変更を保存|Save changes
JPEG・PNG・WebP、10MBまで。中央を正方形に切り抜いて保存します。アイコンはアカウント情報に表示されます。|JPEG, PNG or WebP, up to 10 MB. The center is cropped to a square. The picture appears in your account details.
登録済みのアイコンをこの投稿で公開する|Share my account picture with this report
「変更を保存」を押すと画像を削除します。|Choose Save changes to remove the image.
画像を準備しています…|Preparing image…
プレビューを確認し、「変更を保存」を押してください。|Check the preview, then choose Save changes.
保存しています…|Saving…
アカウント情報を更新しました。|Account details updated.
アカウント情報を保存できませんでした。|Could not save account details.
JPEG・PNG・WebPの画像を選択してください。|Choose a JPEG, PNG or WebP image.
画像は10MB以下で選択してください。|Choose an image no larger than 10 MB.
画像を読み込めませんでした。別の画像を選択してください。|Could not read the image. Choose another image.
画像のサイズが大きすぎるか、読み込めません。|The image is too large or could not be read.
この端末では画像を処理できません。|This device cannot process the image.
画像を小さくして、もう一度選択してください。|Make the image smaller and try again.
アイコン画像の形式またはサイズが正しくありません。|The account image format or size is invalid.
アイコン画像を読み込めません。|Could not read the account image.
アイコン画像が正しくありません。|The account image is invalid.
アイコン画像は256px以内のJPEGで保存してください。|Save the account image as a JPEG up to 256 pixels.
自動|Auto
地形データの範囲|Terrain coverage
日本付近のみ|Japan only
全球版|Global
自動は日本の詳細地形と全球版を併用します。全球版はグレーで表示し、日本も含めて同じデータで統一しますが、拡大時の地形は粗くなります。|Auto combines detailed terrain in Japan with global hillshade. Global uses one grayscale dataset everywhere, including Japan, with less detail when zoomed in.
AMeDASグラフの表示|AMeDAS chart display
観測グラフの表示|Observation charts
昨日から連続|Yesterday and today
日別|Separate days
昨日と今日の観測値を一続きで表示するか、日ごとに切り替えて表示するかを選びます。|Show yesterday and today on one timeline, or switch between separate daily charts.
観測点のグラフを、昨日から連続して表示するか日ごとに表示するかを選びます。|Choose a continuous timeline from yesterday or separate daily observation charts.
時計バーのボタン|Clock bar button
よく使う機能を割り当て|Choose a shortcut
時計バー左端のボタンから開く機能を選びます。初期設定はサポートです。|Choose what the left button in the clock bar opens. Support is the default.
開く機能|Feature to open
設定を保存できませんでした。再読み込みするまで適用されます。|Could not save the setting. It applies until you reload.
選択した機能は現在利用できないため、サポートを表示しています。|The selected feature is unavailable, so Support is shown.
AIチャット|AI chat
Wolfxへ再接続中|Reconnecting to Wolfx
長押しして並べ替え（キーボードは Alt＋矢印）|Hold to reorder (keyboard: Alt + arrow keys)
並び順を保存しました。|Order saved.
並び順を変更しました。この端末では保存できません。|Order changed. It cannot be saved on this device.
並べ替え中。移動先で指を離してください。|Reordering. Release at the new position.
並べ替えを取り消しました。|Reordering cancelled.
一般|General
表示の配色や言語、画面下のボタンの並び順を設定します。|Change the appearance, language and order of the bottom tabs.
観測データの配色や地形の見え方、防災マップの保存ファイルを管理します。|Manage observation colors, terrain appearance and saved hazard maps.
地震の震央分布や、緊急地震速報を受信したときの表示を設定します。|Choose how earthquake locations and earthquake early warnings are displayed.
よく見る地域を保存し、お知らせ通知の受信を設定します。|Save areas you check often and manage announcement notifications.
ログイン状態や、MeteoScopeアカウントの登録情報を確認します。|Check your sign-in status and MeteoScope account details.
使い方、情報の出典、利用条件や更新履歴を確認できます。|Find help, data sources, terms of use and update history.
起動時の表示・メニュー・外観|Startup, feature menu and appearance
起動時の表示、機能メニュー、外観や言語を設定します。|Choose what opens at startup, customize the feature menu, and change the appearance or language.
起動時の表示|Startup view
最初のタブ・地図範囲・写真|Initial tab, map view and photo
最初に開くタブ|Tab to open at startup
前回のタブ|Last used tab
最初に表示する地図|Map view at startup
標準の日本周辺|Default view of Japan
保存した地図範囲|Saved map view
前回の地図範囲|Last used map view
起動写真|Startup photo
写真の表示時間|Photo display time
最低3秒|At least 3 seconds
地図を読み込んだらすぐ閉じる|Close when the map is ready
すべてからランダム|Random from all photos
季節に合わせる|Match the season
全写真から選び、画面の向きに合う写真を優先します。「季節に合わせる」では今の季節と通年の写真を表示します。|All photos are eligible, with a preference for the screen orientation. Match the season shows photos tagged for the current season and year-round photos.
今の地図範囲を保存|Save current map view
地図範囲はまだ保存されていません。|No map view has been saved yet.
次回の起動から適用します。リンクで指定されたタブを優先します。地図範囲はこの端末内に保存します。|Applies the next time the app opens. A tab specified in a link takes priority. The map view is saved on this device.
今の地図範囲を保存しました。|Current map view saved.
地図の読み込み完了後にお試しください。|Try again after the map has loaded.
標準に戻しました。|Defaults restored.
機能メニューの編集|Customize feature menu
表示する機能・お気に入り|Visible features and favorites
お気に入りを先頭に表示します。並び順はメニューの長押しで変更できます。設定は常に表示します。|Favorites appear first. Press and hold an item in the menu to reorder it. Settings is always visible.
表示|Show
お気に入り|Favorite
表示・お気に入りを標準に戻す|Reset visibility and favorites
背景の透け具合|Background transparency
半透明|Translucent
不透明|Opaque
要約パネル、下部ボタン、時計、地図上のボタン、メニュー、モーダルの背景にまとめて反映します。文字やアイコンの濃さは変わりません。|Applies to the backgrounds of summary panels, bottom tabs, the clock, map controls, menus and dialogs. Text and icons keep their opacity.
半透明の濃さ|Background opacity
ぼかしの強さ|Blur strength
強い|Strong
スライダーを動かすと、その場で見た目を確認できます。|Move the sliders to preview the changes.
背景を標準に戻す|Reset background appearance
情報量・操作・地形・配色|Map details, controls, terrain and colors
地図の情報量や操作、配色と地形の見え方を設定します。|Adjust the information shown on the map, map controls, colors and terrain.
地図の操作|Map controls
自動フォーカス・地図移動の速さ|Automatic focus and map movement speed
地震選択時に自動フォーカス|Focus the map when selecting an earthquake
地震フォーカスの拡大率|Earthquake focus zoom
広め|Wider view
詳しく|Closer view
震源と観測点が収まる範囲で拡大します。緊急地震速報の自動フォーカスは地震設定で管理します。|The map zooms to fit the epicenter and observation stations. Manage automatic focus for earthquake early warnings in Earthquake settings.
津波情報を開くと発表沿岸に移動|Focus on affected coasts when opening tsunami information
津波情報で地図を傾ける|Tilt the map for tsunami information
地図移動の速さ|Map movement speed
ゆっくり|Slow
速い|Fast
アニメーションなし|No animation
地図の情報量|Map details
AMeDASの表示・行政界|AMeDAS display and administrative boundaries
AMeDASの地点名を表示|Show AMeDAS station names
AMeDASの数値を表示|Show AMeDAS readings
AMeDASの表示サイズ|AMeDAS marker size
小さい|Small
大きい|Large
数値を非表示にすると丸い観測点で表示します。地点名は従来と同じ拡大率から表示します。風向・風速の矢印表示は維持します。|When readings are hidden, stations appear as dots. Station names still appear at the same zoom level, and wind arrows remain visible.
行政界を表示|Show administrative boundaries
行政界の濃さ|Boundary opacity
やや薄い|Medium
地図・表示|Map & Display
地域・通知|Areas & Notifications
アカウント|Account
ガイドの目次|Guide topics
撮影時の画面例|Screenshot example
地図の基本|Map basics
下部のタブで情報を切り替える|Switch views with the bottom tabs
雨雲レーダーの要約パネルと下部のタブ|The radar summary panel and bottom tabs
画面下のタブから、アメダス・警報・レーダー・台風・地震を開けます。|Use the tabs at the bottom to open AMeDAS, Warnings, Radar, Typhoon or Earthquakes.
下部の地震・火山ボタンを素早く2回タップすると、地震と火山が切り替わります。|Double-tap the Earthquakes or Volcanoes button in the bottom bar to switch between the two views.
雨雲レーダーでは、要約パネルの時刻を選ぶと、その時刻の雨雲を確認できます。|In Radar, select a time in the summary panel to see the radar image for that time.
詳細と地図の見方|Details and map tools
要約パネルを上に引き出す|Pull up the summary panel
開いた地震の詳細パネル。上にハンドルがあり、震源と各地の震度が表示されている|The expanded earthquake details panel, with a handle at the top and the epicenter and observed intensities below
要約パネル上端のバーを上に引くと、詳しい情報が開きます。地震では、一覧から地震を選ぶと各地の震度を確認できます。|Drag the handle at the top of the summary panel upward to see more. In Earthquakes, select an event to view observed intensities by location.
地図の色や記号は凡例で確認できます。現在地ボタンを使うと、位置情報の許可後に周辺へ移動できます。|Use the legend to read map colors and symbols. The location button moves the map to your area after you grant location access.
アカウント作成|Create an account
新規作成からアカウントを登録する|Register a MeteoScope account
アカウントID、表示名、パスワードを入力する新規作成フォーム|The registration form with fields for an account ID, display name and password
設定 → アカウント|Settings → Account
「新規作成」を選び、アカウントID、表示名、パスワードを入力します。|Select Create account and enter an account ID, a display name and a password.
プライバシーポリシーを確認し、同意のうえ「アカウントを作成」を押します。|Review the Privacy Policy, give your consent and press Create account.
アカウントIDは非公開です。表示名はランキングや投稿に表示されます。|Your account ID is private. Your display name appears on leaderboards and posts.
アカウント設定を開く|Open account settings
お知らせ通知を有効にする|Enable announcement notifications
お知らせ通知の設定。通知は無効で、有効にするボタンが表示されている|Notification settings showing that notifications are off and an Enable button
設定 → 地域・通知 → お知らせ通知|Settings → Areas & Notifications → Notifications
「有効にする」を押し、ブラウザーや端末に表示される通知の許可を選びます。|Press Enable, then allow notifications when your browser or device asks.
iPhone・iPadでは、Safariの共有メニューで「ホーム画面に追加」を選びます。「Webアプリとして開く」が表示されたらオンにし、ホーム画面のアイコンから開きます。|On an iPhone or iPad, use Safari’s Share menu to add MeteoScope to the Home Screen. Turn on Open as Web App if shown, then launch MeteoScope from its icon.
お知らせ通知はメンテナンスなどの運営からの案内です。気象警報や地震速報は、アプリの画面や公式情報で確認してください。|Notifications are for service announcements such as maintenance. Check the app or official sources for weather warnings and earthquake alerts.
通知設定を開く|Open notification settings
よく見る市区町村を登録する|Save the places you check often
マイエリアの市区町村検索欄と現在地を追加するボタン|The My areas search field and the button to save your current location
設定 → 地域・通知 → マイエリア|Settings → Areas & Notifications → My areas
市区町村名を入力し、検索結果から登録する地域を選びます。|Enter a municipality and select the location you want to save from the results.
位置情報を許可しているときは、「現在地をマイエリアに追加」を使えます。|If you have granted location access, you can choose Add current location to My areas.
登録した地域は、警報・雨雲・台風の補助表示で確認できます。|Saved areas are available in the additional information for warnings, radar and typhoons.
マイエリア設定を開く|Open My areas settings
サポート・情報|Support & About
外観・言語・表示切替|Appearance, language and tab order
地形表示・防災マップ|Terrain and hazard maps
地形表示・配色・防災マップ|Terrain, colors and hazard maps
データの配色|Data colors
観測項目|Observation metric
集計時間|Accumulation period
3時間|3 hours
24時間|24 hours
凡例の観測項目|Legend metric
凡例の降水時間|Legend precipitation period
色と値の対応|Colors and values
上が高い値、下が低い値です。|Higher values at the top, lower values below.
連続配色：値は色の目安です。|Continuous colors: values are reference points.
色は値に応じて連続的に変わります。下の値は色の目安です。|Colors vary continuously with the value. The values below are reference points.
値の区分ごとに色が変わります。|Colors change at the boundaries of each bin.
この項目は単色で表示します。|This metric uses a single color.
AMeDAS・震度・長周期地震動階級|AMeDAS, seismic intensity and long-period classes
MeteoScope独自配色|MeteoScope colors
気象庁配色|JMA colors
AMeDASの配色|AMeDAS colors
震度の配色|Seismic intensity colors
長周期地震動階級の配色|Long-period ground-motion colors
気温の配色例|Temperature color preview
気温データなし|Temperature data unavailable
震度の配色例|Seismic intensity color preview
長周期地震動階級の配色例|Long-period ground-motion color preview
地震の震度|Seismic intensity
項目ごとに配色を選べます。地図・凡例・パネルに反映し、この端末に保存します。|Choose colors for each product. They apply to maps, legends and panels, and are saved on this device.
気象庁配色のAMeDASは、気象庁の区分に合わせて色分けします。気圧には階級別配色がないため単色で表示します。|JMA colors use JMA's AMeDAS bins. Pressure uses a single color because JMA has no classified pressure color scale.
海面気圧（階級別配色なし）|Sea-level pressure (no classified color scale)
気象庁の配色指針|JMA color guidelines
気象庁の配色指針 ↗|JMA color guidelines ↗
震央分布・緊急地震速報|Epicenter distribution and earthquake early warnings
マイエリア・お知らせ通知|Saved areas and notifications
使い方・ご意見・更新履歴|Help, feedback and update history
設定カテゴリ|Settings categories
設定の検索結果|Settings search results
設定に戻る|Back to Settings
一般に戻る|Back to General
地図・表示に戻る|Back to Map & Display
地域・通知に戻る|Back to Areas & Notifications
サポート・情報に戻る|Back to Support & About
検索結果に戻る|Back to Search results
1本指やマウスで範囲を囲みます。2本指やホイールで拡大・縮小できます。|Trace the area with one finger or the mouse. Use two fingers or the wheel to zoom.
更新が遅れています · 前回のデータを表示中|Updates delayed · Showing previous data
オフライン · 情報が最新でない場合があります|Offline · Information may be out of date
表示する観測項目|Observation metric
地点の観測|Station observations
点線枠は震源座標の丸め幅を表示|The dashed frame shows the coordinate rounding range.
検索期間|Search period
検索結果|Search results
取得失敗|Unavailable
一部取得|Partial results
公開待ち|Awaiting publication
件数上限|Record limit
検索中断|Search cancelled
一部のデータの取得に失敗しました。再試行できます|Some data could not be retrieved. You can retry.
一部の期間の取得に失敗しました。再試行できます|Some periods could not be retrieved. You can retry.
一部の地震データを表示できません。再試行できます|Some earthquake records cannot be displayed. You can retry.
一部の地震データが不正なため表示できません。|Some earthquake records are invalid and cannot be displayed.
取得上限に達しました。期間や条件を絞って検索できます|The retrieval limit was reached. Narrow the period or filters.
指定した期間の一部は、気象庁でまだ公開されていません|Part of this period has not yet been published by JMA.
検索は全件取得まで完了していません|The search has not retrieved all records.
条件変更のため検索を中断しました|Search cancelled because the filters changed
1919年〜公開済みの最新日・震度1以上を検索|Search intensity 1 or higher, from 1919 through the latest published date
地震データを検索しています|Searching earthquake records
一部の期間を取得できていません|Some periods could not be retrieved
条件に一致する地震はありません|No earthquakes match these filters
地図の震央を選ぶと詳細を表示|Select an epicenter on the map for details
雲画像を取得中です。|Loading satellite imagery.
雲画像を取得できませんでした。|Unable to load satellite imagery.
気象庁ひまわり|JMA Himawari
画像の種類|Image type
全球（10分間隔）|Full disk (10 min)
日本域（2分30秒間隔）|Japan (2 min 30 sec)
可視画像|Visible imagery
赤外画像|Infrared imagery
水蒸気画像|Water vapor imagery
トゥルーカラー再現画像|True color imagery
雲頂強調画像|Cloud-top enhancement
可視|Visible
赤外|Infrared
水蒸気|Water vapor
雲頂強調|Cloud tops
夜間の領域は暗く表示されます。|Nighttime areas appear dark.
暖色は雲頂の高い領域を示します。|Warm colors highlight higher cloud tops.
対応する時刻なし|No matching time
気象庁の過去観測データ|JMA historical observations
最大階級|Max class
長周期地震動|Long-period ground motion
長周期地震動階級|Long-period ground-motion class
長周期地震動階級は震度とは異なる指標です。|Long-period ground-motion class is a different measure from seismic intensity.
この地震の長周期地震動に関する観測情報は取り消されました。|The long-period ground-motion observation report for this earthquake has been cancelled.
階級1未満|Below class 1
階級1|Class 1
階級2|Class 2
階級3|Class 3
階級4|Class 4
地域別|By region
観測点別|By station
気象庁の解説|JMA explanation
前の時刻|Previous time
次の時刻|Next time
最新の実況へ|Go to latest analysis
最新の観測へ|Go to latest observation
1時刻のみ|One time available
湖と貯水池|Lakes and reservoirs
湖沼: 国土数値情報（2005年・MeteoScope加工）|Lakes: MLIT National Land Numerical Information (2005, processed by MeteoScope)
国土数値情報（湖沼データ）・国土交通省|Lake data, National Land Numerical Information, MLIT
データの利用条件|Data terms of use
をご確認ください。|Please review these terms.
（2005年9月時点、商用可）をMeteoScopeが加工しています。全ての池や現在の湖岸を網羅せず、原典由来の時間的・空間的誤差があります。測量・航行・浸水範囲の判定には使用しないでください。|MeteoScope processes the September 2005 data (commercial use permitted). It does not include every pond or current shoreline and has temporal and spatial errors inherited from its sources. Do not use it for surveying, navigation, or determining inundation areas.
東北地方|Tohoku Region
関東地方|Kanto Region
北陸地方|Hokuriku Region
甲信地方|Koshin Region
東海地方|Tokai Region
近畿地方|Kinki Region
中国地方|Chugoku Region
四国地方|Shikoku Region
九州地方|Kyushu Region
沖縄地方|Okinawa Region
天気予報や防災情報を聞けます|Ask about weather forecasts and disaster information
明日の天気は？|What is tomorrow's weather forecast?
明日の降水確率は？|What is tomorrow's precipitation probability?
早期注意情報は？|What does the early warning information say?
回答対象外|Outside the supported scope
指定された種類の情報は回答対象外です。|This type of information is excluded from the chat.
回答対象外です。利用回数は消費していません。|This topic is excluded. Your question allowance was not used.
AIを使用していません。1日10回の制限には含まれません。|AI was not used. This answer does not count toward the daily limit of 10.
本日のAI利用枠に達しました。AIを使用しない回答は引き続き利用できます。AI回答は日本時間9時に再開します。|Today's AI allocation is exhausted. Answers that do not use AI remain available. AI answers resume at 09:00 JST.
AIの利用状態を確認できません。AIを使用しない回答は引き続き利用できます。|AI availability could not be checked. Answers that do not use AI remain available.
自治体の避難指示・避難所の開設状況・避難経路は回答対象外です。|Municipal evacuation orders, shelter availability and evacuation routes are excluded.
天気予報・早期注意情報・警報、地震・津波、アメダス、台風、火山、潮位、指定河川洪水予報など、MeteoScopeが取得する資料について質問できます。雨雲・雷・雲画像・キキクルは配信時刻を確認できますが、このチャットでは画像から地点の雨量や危険度を読み取りません。解除時刻や安全を保証するものではありません。重要な判断は最新の公式発表で確認してください。|Ask about MeteoScope data including forecasts, early warning information, warnings, earthquakes, tsunamis, AMeDAS, typhoons, volcanoes, tides and river flood bulletins. Radar, lightning, satellite and risk-map metadata provide publication times; this chat does not read local rainfall or risk from images.
AIを使用する回答は1人1日10回（日本時間9時リセット）。AIを使用しない回答は回数に含まず、上限到達後も利用できます。AI回答はサービス全体の無料利用枠にも制限されます。AIを呼び出した後の失敗も上限に含みます。会話は画面を閉じると消去します。一般的な身の守り方は説明できます。河川洪水予報は配信資料の範囲で回答します。自治体の避難指示・避難所の開設状況・避難経路は回答対象外です。天気図・高層観測・緊急地震速報（EEW）も回答対象外です。地震予知や独自の津波到達予測は行いません。|Up to 10 AI-powered answers per person per day, resetting at 09:00 JST. Answers that do not use AI are not counted and remain available after the limit. AI answers also depend on the shared free allocation. Failures after an AI call still count. The conversation is cleared when closed. General protective actions and retrieved river flood bulletins are supported. Municipal evacuation orders, shelter availability and evacuation routes are excluded. Weather charts, upper-air observations and EEW are also excluded. This chat does not predict earthquakes or independently estimate tsunami arrival times.
開発者：|Developer:
計算コードと想定震源域の公開、およびMeteoScopeへの移植・利用許可に感謝します。|Thank you for publishing the simulation code and source-region models, and for permitting their use and adaptation in MeteoScope.
WE-Simulatorを開く ↗|Open WE-Simulator ↗
この断層でシミュレーション|Simulate this fault
主要活断層のデータ|Active fault data
産総研（GSJ）|Geological Survey of Japan (GSJ)
産総研の断層データを読み込み中です。|Loading GSJ active fault data.
産総研の断層データを読み込めなかったため、気象庁の活断層を表示しています。|GSJ active fault data could not be loaded. Showing JMA active faults.
ソースコード ↗|Source code ↗
地盤補正なし|Without ground correction
解析中|Analyzing
1点検知・初期推定|Single-station detection / initial estimate
仮定位置|Assumed position
緊急地震速報の警報対象地域|EEW warning areas
シミュレーション（実際の発表ではありません）|Simulation (not an actual bulletin)
震源地名不明|Unknown epicenter
自治体から選ぶ|Municipal maps
PDF・画像|PDF / images
防災マップの表示方法|Hazard map source
お住まいの自治体のハザードマップを探せます。|Find hazard maps published by your municipality.
都道府県を選択|Select a prefecture
市区町村を選択|Select a municipality
災害の種類|Hazard type
すべての種類|All types
自治体の一覧を読み込み中...|Loading the municipality directory...
市区町村を読み込み中...|Loading municipalities...
都道府県と市区町村を選んでください。|Select a prefecture and municipality.
市区町村を選んでください。|Select a municipality.
一覧を読み込めませんでした。再読み込みしてください。|The directory could not be loaded. Please retry.
資料を選ぶと、自治体の公式ページを別タブで開きます。|Select a map to open the official municipal page in a new tab.
Web地図を開く|Open web map
PDFを開く|Open PDF
地図・PDFの掲載ページを開く|Open the map and PDF listing
見つからない・開けない場合|If a map is missing or will not open
最新の公式ページを検索|Search for the current official page
選択中の自治体と災害の種類で検索します。|Search using the selected municipality and hazard type.
国土地理院の自治体別一覧|GSI municipality directory
自治体が公開する資料の一覧を確認できます。|Check the directory of maps published by the municipality.
MeteoScopeがリンク先を独自に置換|Link destination independently replaced by MeteoScope
確認日|Checked on
国土地理院の元リンク|Original GSI-listed link
この種類の資料は一覧に掲載されていません。災害リスクがないことを示すものではありません。|No maps of this type are listed. This does not mean there is no hazard.
出典：国土地理院「わがまちハザードマップ」 ↗|Source: GSI municipal hazard map directory ↗
一覧に未掲載の資料もあります。最新の内容は自治体の発表をご確認ください。|Some maps may not be listed. Check your municipality for the latest information.
ため池|Reservoirs
地震の揺れ|Earthquake shaking
地盤|Ground conditions
液状化|Liquefaction
建物被害|Building damage
火災|Fire
避難|Evacuation
総合防災|All-hazards maps
内水|Inland flooding
高潮|Storm surge
気象庁の資料に基づく制度・防災対応の解説です。現在の発表状況とは区別してください。|General explanations of the advisory system and preparedness based on JMA guidance. This is separate from the current bulletin status.
公式ページの最新掲載欄です。掲載日と現在の発表状況は異なります。有効・解除の判定はしていません。|The latest publication block on the official page. Publication date differs from current status; validity or cancellation has not been determined.
公式資料を取得できません。発表なしを意味しません。|The official source could not be retrieved. This does not mean no advisory exists.
南海トラフ臨時情報と後発地震注意情報の違いは？|How do Nankai Extra Information and the subsequent-earthquake advisory differ?
質問と直近の会話はMeteoScopeのAPIへ送信します。AIで回答する場合はCloudflare Workers AIにも送信します。個人情報は入力しないでください。|Your question and recent messages are sent to MeteoScope’s API. For AI-generated answers, they are also sent to Cloudflare Workers AI. Do not enter personal information.
大雨のとき、避難はどう判断する？|How do I decide about evacuation during heavy rain?
地震のとき、どう身を守り避難する？|How do I protect myself and evacuate during an earthquake?
津波から避難するときの行動は？|How do I evacuate from a tsunami?
避難行動の基本|Evacuation basics
気象庁の資料に基づく一般的な避難行動です。現在の避難指示や避難所の開設状況は取得していません。|General evacuation actions based on JMA guidance. Current municipal orders and shelter opening status are not retrieved.
気象庁の用語解説です。現在の地域の発表状況は示していません。|JMA terminology reference. This does not describe the current local bulletin status.
回答を準備しています|Preparing an answer
回答を準備しています…|Preparing an answer…
最新の回答へ ↓|Latest answer ↓
警報と注意報はどう違う？|What is the difference between a warning and an advisory?
震度とマグニチュードはどう違う？|What is the difference between intensity and magnitude?
津波の第一波と最大波はどう違う？|What is the difference between the first and maximum tsunami waves?
気象庁の資料から確認|Checked JMA source data
確認した範囲では、この市区町村の観測震度が掲載された地震を確認できませんでした。|No earthquakes with a reported intensity in this municipality were confirmed within the checked range.
気象庁 ↗|JMA ↗
気象庁 防災情報XML「府県天気予報・府県週間天気予報」|JMA Disaster Information XML: local and weekly forecasts
選んだ高層天気図を開く ↗|Open selected upper-air chart ↗
愛知|Aichi
愛媛|Ehime
茨城|Ibaraki
岡山|Okayama
岩手|Iwate
岐阜|Gifu
宮城|Miyagi
群馬|Gunma
香川|Kagawa
佐賀|Saga
埼玉|Saitama
三重|Mie
山形|Yamagata
山口|Yamaguchi
山梨|Yamanashi
滋賀|Shiga
新潟|Niigata
神奈川|Kanagawa
静岡|Shizuoka
石川|Ishikawa
長野|Nagano
鳥取|Tottori
島根|Shimane
徳島|Tokushima
栃木|Tochigi
奈良|Nara
福井|Fukui
福岡|Fukuoka
福島|Fukushima
兵庫|Hyogo
札幌管区気象台|Sapporo Regional Headquarters
東京管区気象台|Tokyo Regional Headquarters
大阪管区気象台|Osaka Regional Headquarters
旭川地方気象台|Asahikawa Local Meteorological Office
釧路地方気象台|Kushiro Local Meteorological Office
室蘭地方気象台|Muroran Local Meteorological Office
稚内地方気象台|Wakkanai Local Meteorological Office
函館地方気象台|Hakodate Local Meteorological Office
網走地方気象台|Abashiri Local Meteorological Office
選択した並び順の先頭1,000件を表示しています。|Showing the first 1,000 results in the selected order.
期間や条件を絞って再検索してください。|Narrow the period or filters and search again.
過去|Past
震央一覧|Epicenters
12時間から11日先までの予報|Forecasts from 12 hours to 11 days ahead
1か月予報|One-month outlook
1か月予報・各種時系列|One-month outlook · Time series
1か月予報・高偏差確率|One-month outlook · Large-anomaly probabilities
1か月予報・実況解析図|One-month outlook · Analysis charts
1か月予報・熱帯・中緯度予想図|One-month outlook · Tropical and mid-latitude forecast charts
1か月予報・北半球予想図|One-month outlook · Northern Hemisphere forecast charts
1時間降水量|Hourly precipitation
1週間〜11日後の予報|Forecasts 7–11 days ahead
1週間後まで|Up to one week ahead
2週間・1か月予報|Two-week and one-month outlooks
2週間予報|Two-week outlook
2週間予報・各種時系列|Two-week outlook · Time series
2週間予報・確率予報図|Two-week outlook · Probability charts
2週間予報・実況解析図|Two-week outlook · Analysis charts
2週間予報・北半球予想図|Two-week outlook · Northern Hemisphere forecast charts
3〜4日後の予報|Forecasts 3–4 days ahead
5〜6日後の予報|Forecasts 5–6 days ahead
AI応答で確認できた使用量|Usage reported by AI responses
Cloudflare FreeのAI枠|Cloudflare Free AI allowance
アカウント全体のAI使用量|Account-wide AI usage
1アカウントの上限|Per-account limit
この集計では取得できません。Cloudflare管理画面で確認してください。|Unavailable in this summary. Check the Cloudflare dashboard.
チャットの使用量上限（予約含む）|Chat usage budget (including reservations)
なし（AI使用量で自動停止）|None (automatically stops at the AI budget)
稼働設定|Operating status
使用量が未確定の受付|Requests with unconfirmed usage
使用量未確定分の予約|Reservations for unconfirmed usage
次の回数リセット|Next request-count reset
今日の受付（失敗含む）|Today's requests (including failures)
全体の回数上限|Overall request limit
停止（本日のAI無料枠に到達）|Stopped (daily free AI allowance reached)
停止（本日の受付予算を確保できません）|Stopped (daily request budget unavailable)
有効（EA限定）|Enabled (early access only)
JVDNの火山ページを開く|Open the JVDN volcano page
気象庁の火山ページを開く|Open the JMA volcano page
過去の高層天気図を探す|Find archived upper-air charts
該当する市区町村が見つかりません。|No matching municipalities.
各地の震度（市区町村）|Local intensities (municipalities)
気圧面|Pressure level
気温グラフの凡例|Temperature chart legend
気温ランキング種別|Temperature ranking type
天気図の種類|Chart type
最新の実況|Latest analysis
保存用|Archive
アジアの高層実況図|Upper-air analysis for Asia
直近24時間の実況図を観測時刻で選べます。|Choose an observation time from the last 24 hours of analysis charts.
その他の実況図|More analysis charts
気象庁の高層天気図一覧|JMA upper-air chart index
気象庁の数値予報天気図一覧|JMA forecast chart index
画像を開く|Open image
観測時刻|Observation time
気象庁の保存用天気図一覧（さらに古い資料の案内）↗|JMA archived chart index (including older records) ↗
警報・注意報データを取得できませんでした。|Could not retrieve warnings and advisories.
警報、危険度、河川、地震などを現在地に合わせて整理します。|Warnings, risk levels, river conditions and earthquakes relevant to your location.
現在の大気の状態|Current atmospheric conditions
現在地で、発表中の重要な防災情報は確認されていません|No active major disaster bulletins were found for your location
現在地で観測|Observed at your location
現在地で震度を観測した直近の地震はありません|No recent earthquakes with observed intensity at your location
現在地に関連する発表はありません|No relevant announcements for your location
現在地に近いAMeDAS観測値|Nearby AMeDAS observations
現在地の雨雲時系列|Local radar timeline
現在地の震度|Local intensity
現在地を取得|Get location
現在地を取得すると、この地域の防災情報をまとめて表示します。|Get your location to see a summary of local disaster information.
現在地を取得できません|Could not obtain location
現在地を取得中です...|Getting location…
現在地取得中|Getting location
現在地周辺|Near your location
公開月を読み込めませんでした。気象庁の一覧から確認してください。|Could not load available months. Check JMA's index.
気象庁は保存用天気図を3か月後の月末ごろに公開します。|JMA publishes archived charts near the end of the month, three months later.
公開済みの年月|Available archive months
高層の気温・風・湿数など|Upper-air temperature, wind and dew-point depression
高層断面図（東経140度）|Upper-air cross-section (140°E)
今日の最低海面気圧ランキングを取得できません|Today's minimum sea-level pressure ranking is unavailable
今日の風速ランキングを取得できません|Today's wind ranking is unavailable
最高気圧|Highest pressure
最高湿度|Highest humidity
最低気圧|Lowest pressure
最低湿度|Lowest humidity
最小積雪深|Minimum snow depth
最大積雪深|Maximum snow depth
最小風速|Minimum wind speed
資料を読み込めませんでした。|Could not load charts.
時刻|Time
取得できた台風・熱帯低気圧をここに表示します。|Available typhoons and tropical depressions appear here.
週間アンサンブル・支援図|Weekly ensemble and guidance charts
週間アンサンブル予報図|Weekly ensemble forecast charts
週間予報や2週間予報の参考資料|Guidance for weekly and two-week outlooks
週間予報支援図|Weekly forecast guidance charts
上層・広域天気図|Upper-air and large-area charts
数値予報モデルの計算結果を示す参考資料です。誤差が大きい場合があります。防災行動は気象庁の情報を基に判断してください。|Reference material showing numerical weather model output, which can contain large errors. Base disaster-prevention decisions on JMA information.
前24時間降水量（移動合計）|Precipitation over the preceding 24 hours (rolling total)
全国予報を読み込めません。時刻表示は継続します。|Cannot load nationwide forecasts. The clock will continue.
台風・熱帯低気圧|Typhoons and tropical depressions
熱帯低気圧|Tropical depression
温帯低気圧|Extratropical low
大型|Large
超大型|Very large
単一予想|Single forecast
短期・中期予報天気図|Short- and medium-range forecast charts
短期予報|Short-range forecast
断面図は、位置と深さがそろう2件以上の地震で表示します。|A cross-section requires at least two earthquakes with valid locations and depths.
地域予報|Regional forecasts
地形はOFFです。地図右上の時刻表示の下にある「地形」でONにしてください。|Terrain is off. Enable Terrain in the map layers menu.
地震回数|Earthquake count
地図に表示|Shown on map
地図を指やマウスでなぞって、震央の検索範囲を囲んでください。|Draw around the epicenter search area using a finger or mouse.
地図上の囲み範囲内の震央を検索します。|Search epicenters within the area drawn on the map.
長期予報|Long-range outlook
長期予報天気図|Long-range outlook charts
投稿地点：現在地を取得してください|Report location: get your current location
日本 850hPa予想気温・風|Japan: forecast 850 hPa temperature and wind
年月|Year and month
発表中の早期注意情報はありません|No early warning outlook is currently in effect
風速ランキング種別|Wind ranking type
保存用天気図の公開月を読み込んでいます…|Loading available archive months…
秋田駒ケ岳|Akita-Komagatake
北海道駒ケ岳|Hokkaido-Komagatake
雨一時強く降る|Rain, briefly heavy
雨時々止む|Rain, stopping at times
雪一時強く降る|Snow, briefly heavy
雪時々止む|Snow, stopping at times
気象庁 令和8年8月千葉豪雨|JMA · August 2026 Chiba heavy rain
気象庁 日本付近で発生した主な被害地震|JMA · Major damaging earthquakes near Japan
気象庁 令和8年度災害時自然現象報告書|JMA · FY2026 natural-disaster reports
気象庁 霧島山（新燃岳）の火山活動|JMA · Volcanic activity at Kirishimayama (Shinmoedake)
気象庁 災害をもたらした気象事例|JMA · Weather events causing disasters
気象庁 過去の地震津波災害|JMA · Historical earthquake and tsunami disasters
国土交通省 水害レポート|MLIT · Flood reports
内閣府 災害教訓の継承|Cabinet Office · Lessons from disasters
九州・山口県を中心|Mainly Kyushu and Yamaguchi
宮崎県・鹿児島県境|Miyazaki–Kagoshima prefectural border
日向灘|Hyuganada
石川県能登地方を中心|Mainly Noto, Ishikawa
九州から東北の広い範囲|Widespread areas from Kyushu to Tohoku
東日本を中心|Mainly eastern Japan
北海道胆振地方|Iburi, Hokkaido
西日本を中心|Mainly western Japan
関東・東北地方|Kanto and Tohoku
長野県・岐阜県境|Nagano–Gifu prefectural border
広島県広島市を中心|Mainly Hiroshima City
東北地方太平洋沖|Off the Pacific coast of Tohoku
紀伊半島を中心|Mainly the Kii Peninsula
新潟県中越地方|Chuetsu, Niigata
東京都三宅島|Miyakejima, Tokyo
北海道有珠山|Usuzan, Hokkaido
長崎県雲仙岳|Unzendake, Nagasaki
北海道から沖縄の太平洋沿岸|Pacific coast from Hokkaido to Okinawa
東海地方を中心|Mainly Tokai
福井平野を中心|Mainly the Fukui Plain
紀伊半島東部沖|Off the eastern Kii Peninsula
関東地方南部|Southern Kanto
北海道十勝岳|Tokachidake, Hokkaido
鹿児島県桜島|Sakurajima, Kagoshima
三陸沿岸|Sanriku coast
福島県磐梯山|Bandaisan, Fukushima
群馬県・長野県境|Gunma–Nagano prefectural border
富士山南東斜面|Southeastern slopes of Fujisan
房総半島を中心|Mainly the Boso Peninsula
中国地方・九州北部|Chugoku and northern Kyushu
東海・関東地方を中心|Mainly Tokai and Kanto
長野県・鹿児島県など|Nagano, Kagoshima and other areas
北陸地方など日本海側|Hokuriku and other Sea of Japan coastal areas
鹿児島県沖永良部島を中心|Mainly Okinoerabu Island, Kagoshima
西日本から東日本の広い範囲|Widespread areas from western to eastern Japan
日本列島の太平洋側を中心|Mainly the Pacific side of Japan
沖縄県宮古島を中心|Mainly Miyakojima, Okinawa
九州北部・中国・近畿地方|Northern Kyushu, Chugoku and Kinki
山陰・北陸地方|Sanin and Hokuriku
北陸地方を中心|Mainly Hokuriku
近畿地方を中心|Mainly Kinki
長野県伊那谷など|Ina Valley, Nagano, and other areas
伊豆半島・関東地方|Izu Peninsula and Kanto
北海道・東北地方を中心|Mainly Hokkaido and Tohoku
岩手県内陸南部|Southern inland Iwate
新潟県上中越沖|Off Joetsu and Chuetsu, Niigata
能登半島沖|Off the Noto Peninsula
十勝沖|Off Tokachi
安芸灘|Akinada
釧路沖|Off Kushiro
浦河沖|Off Urakawa
伊豆大島近海|Near Izu Oshima
伊豆半島沖|Off the Izu Peninsula
根室半島南東沖|Southeast of the Nemuro Peninsula
八丈島東方沖|East of Hachijojima
三陸沖北部|Northern offshore Sanriku
宮崎県えびの地方|Ebino area, Miyazaki
長野県松代町周辺|Around Matsushiro, Nagano
新潟県下越沖|Off Kaetsu, Niigata
越前岬沖|Off Cape Echizen
石川・福井・岐阜県境|Ishikawa–Fukui–Gifu prefectural borders
鹿児島県口永良部島|Kuchinoerabujima, Kagoshima
東京都伊豆大島|Izu Oshima, Tokyo
紀伊半島沖|Off the Kii Peninsula
愛知県三河地方|Mikawa, Aichi
静岡県伊豆地方|Izu, Shizuoka
秋田県・岩手県境|Akita–Iwate prefectural border
山形県庄内地方|Shonai, Yamagata
島根県浜田市周辺|Around Hamada, Shimane
飛騨・越中地方|Hida and Etchu
江戸とその周辺|Edo and surrounding areas
東海から四国の太平洋沿岸|Pacific coast from Tokai to Shikoku
長野盆地周辺|Around the Nagano Basin
東海・近畿・四国地方|Tokai, Kinki and Shikoku
気象庁が公開する選定事例です。各事例の時刻を選ぶと、当時の情報ページが別タブで開きます。|Selected cases published by JMA. Select a time to open the corresponding historical information in a new tab.
事例一覧を読み込めませんでした。気象庁の公式ページで確認してください。|Could not load the cases. Check the official JMA page.
一致する事例がありません。|No matching cases.
気象庁の事例一覧を読み込んでいます…|Loading JMA disaster cases…
この資料に発表中の気象警報・注意報はありません。安全を保証する表示ではありません。|No active weather warnings or advisories are listed in this bulletin. This does not guarantee safety.
警報・注意報級の時間帯の掲載はありません。警報解除の確約ではありません。|No warning- or advisory-level periods are listed. This does not guarantee that an alert has ended.
最新の継続・解除状況は気象庁の画面でも確認してください。|Also check JMA for the latest continuing or lifted status.
選択した市区町村|Selected municipality
地域一覧を取得できませんでした。|Could not load the area list.
全予報区の概要|All forecast areas
最新の発表を確認|Check latest bulletin
気象|Weather
本日|Today
再現する時刻|Replay time
この時刻の情報を見る|View information at this time
南岳山頂火口|Minamidake summit crater
強い対流雲|Strong convective clouds
巻雲・高積雲・高層雲・層積雲・積乱雲など|Cirrus, altocumulus, altostratus, stratocumulus, cumulonimbus and others
巻雲・高積雲・層積雲など|Cirrus, altocumulus, stratocumulus and others
巻積雲・高積雲・高層雲など|Cirrocumulus, altocumulus, altostratus and others
高層雲・乱層雲・積乱雲などの下|Below altostratus, nimbostratus, cumulonimbus and others
主に高積雲・層積雲|Mainly altocumulus and stratocumulus
主に積乱雲・強い対流雲|Mainly cumulonimbus and strong convective clouds
現在、台風情報は発表されていません|No typhoon information is currently in effect.
温帯低気圧に変わりました|Became extratropical
熱帯低気圧に変わりました|Became a tropical depression
市区町村|Municipality
市区町村境界、地震区域、都道府県境界は、気象庁の|Municipal, earthquake forecast-area and prefectural boundaries use JMA's
で公開されている、気象庁・地方公共団体・防災科研の観測点名称、表示用座標、所属区分を加工して利用しています。|Station names, display coordinates and affiliations published there by JMA, local authorities and NIED are processed for use in this app.
気象庁の気象警報・注意報、地震情報、津波警報・予報、南海トラフ地震臨時情報・北海道・三陸沖後発地震注意情報の公式資料をもとにAIが説明します。解除時刻や安全を保証するものではありません。重要な判断は最新の公式発表で確認してください。|AI explains JMA weather, earthquake and tsunami information, plus official materials on Nankai Extra Information and Hokkaido–Sanriku subsequent-earthquake advisories. It cannot guarantee safety or when alerts will end. Check the latest official announcements for important decisions.
2週間気温予報・実況解析図|Two-week temperature outlook and analysis charts
アジア 地上気圧・850hPa・500hPa|Asia: surface pressure, 850 hPa and 500 hPa
極東 地上気圧・風・降水量|Far East: surface pressure, wind and precipitation
警報・注意報の表示|Warning and advisory display
現在地の情報を確認しています|Checking information for your location
現在地の防災情報|Local disaster information
更新時刻を取得中...|Checking update time…
気象庁 震度データベース|JMA seismic intensity database
1か月|1 month
1年|1 year
10年|10 years
全期間|All time
検索期間（終了日を基準）|Search period ending on the selected date
マグニチュード（M以上）|Min. magnitude
深さ（km以内）|Max. depth (km)
深さの色分け|Depth color scale
震源の深さ（km）|Hypocenter depth (km)
浅い → 深い|Shallow → Deep
P2P地震情報 ↗|P2P Quake ↗
1919年〜2日前・震度1以上の地震を検索|Search earthquakes with intensity 1 or higher, from 1919 to two days ago
気象庁の震度データベースを検索します。通信障害時は、保存データで代替した期間と更新日時を表示します。|Search the JMA seismic intensity database. If cached data is used during a connection failure, its coverage period and update time are shown.
例：能登、宮城県沖|Example: Noto, off Miyagi
指定なし|Any
震度順|Highest intensity first
規模順|Largest magnitude first
震央地名|Epicenter name
古い日 → 最新|Oldest → Newest
気象庁「日々の震源リスト」|JMA daily hypocenter list
当日・前日は防災情報XMLで発表された有感地震のみを表示しています。同一発表座標の地震は件数付きで重ねて表示します。|For today and yesterday, only felt earthquakes announced in JMA disaster-information XML are shown. Earthquakes with identical published coordinates are grouped with a count.
2日前以前の震源要素は暫定値で、後日変更される場合があります。|Hypocenter parameters for two or more days ago are provisional and may be revised.
表示結果|Map results
地図の範囲|Map area
検索結果の集計|Search results summary
囲み範囲の集計|Selected area summary
日別の地震回数（件）|Daily earthquake counts
全国の日別地震回数（件）|Nationwide daily earthquake counts
全国の日別地震回数|Nationwide daily earthquake counts
空白はデータを取得できていない日です。|Gaps indicate days with unavailable data.
検索できる日付がありません。|There are no dates available to search.
検索結果の日別地震回数|Daily earthquake counts for the search results
囲み範囲の日別地震回数|Daily earthquake counts in the selected area
全規模・全深さの収録件数です。当日・前日の有感地震XMLは含みません。|Counts across all magnitudes and depths. Today's and yesterday's felt-earthquake XML bulletins are excluded.
地図で範囲を囲むと、震源の深さ断面を確認できます。|Draw an area on the map to view a depth cross-section.
気象庁の天気分布予報を地図上に表示します。|Showing JMA gridded weather forecasts on the map.
出典：USGS。確認済みの解析。|Source: USGS. Reviewed analysis.
出典：USGS。確認状態未確定の解析。|Source: USGS. Review status not confirmed.
基礎|Foundation
難易度|Difficulty
この難易度で始める|Start quiz
発展|Advanced
大学導入レベルの大気・地球物理|Introductory university atmospheric and geophysical science
学部基礎の総観気象・宇宙天気|Undergraduate synoptic meteorology and space weather
大気力学・数値予報・宇宙環境|Atmospheric dynamics, numerical prediction and the space environment
熱力学|Thermodynamics
鉛直解析|Vertical profile analysis
湿潤熱力学・湿潤断熱線|Moist thermodynamics and moist adiabats
雲底高度の目安（LCL）|Estimated cloud base (LCL)
可降水量・湿潤静的エネルギー|Precipitable water and moist static energy
勾配Richardson数|Gradient Richardson number
移流・拡散|Advection and diffusion
気圧と層厚（測高公式）|Pressure and layer thickness (hypsometric equation)
熱力学・鉛直解析|Thermodynamics and vertical analysis
大気力学|Atmospheric dynamics
地衡風|Geostrophic wind
温度風|Thermal wind
コリオリ・慣性振動|Coriolis and inertial oscillation
放射|Radiation
黒体・灰色体の放射|Blackbody and greybody radiation
減衰・浮力振動（RK4）|Damped buoyancy oscillation (RK4)
数値実験|Numerical experiments
計算項目|Calculation
計算する|Calculate
数式・単位・近似を確認しながら試算する計算ワークスペースです。研究での利用は、観測データ・既知解・独立した実装と照合してください。|Explore calculations with their equations, units and approximations. For research, check results against observations, known solutions and an independent implementation.
気温・気圧・相対湿度から温位、露点、混合比などを計算します。|Calculate potential temperature, dew point, mixing ratio and other quantities from temperature, pressure and relative humidity.
CSVから温位・乾燥静的安定度・風の鉛直変化を解析します。初期表示は架空のサンプルです。|Analyze potential temperature, dry static stability and wind profiles from CSV data. The initial profile is a fictional example.
相当温位と湿球温度、LCL前後の理想化した気塊上昇を計算します。|Calculate equivalent potential temperature, wet-bulb temperature and idealized parcel ascent below and above the LCL.
持ち上げ凝結高度の温度・気圧と、出発点からの高度差を求めます。実際の雲底の観測値ではありません。|Calculate temperature, pressure and height above the starting point at the lifting condensation level. This is not an observed cloud base.
鉛直CSVの入力範囲だけの水蒸気量と湿潤静的エネルギーを求めます。初期表示は架空のサンプルです。|Calculate water vapor and moist static energy only over the input CSV profile. The initial profile is fictional.
鉛直CSVの乾燥成層と風のシアを比較します。シアがゼロの層は未定義です。初期表示は架空のサンプルです。|Compare dry stratification and wind shear in a CSV profile. Zero-shear layers are undefined. The initial profile is fictional.
1次元の周期領域でトレーサーを移流・拡散させ、数値解と参照解を比較します。|Advect and diffuse a tracer in a one-dimensional periodic domain; compare numerical and reference solutions.
層平均仮温度と上下の気圧から、静力学平衡での層厚を求めます。|Calculate hydrostatic layer thickness from layer-mean virtual temperature and upper and lower pressures.
等圧面のジオポテンシャル高度勾配から地衡風を計算します。南緯は負で入力します。|Calculate geostrophic wind from geopotential-height gradients on a pressure surface. Enter southern latitudes as negative.
層内の一定温度勾配から、上下の地衡風の差を計算します。|Calculate the difference between upper and lower geostrophic winds using a constant layer temperature gradient.
コリオリ係数・慣性周期・Rossby数を求め、自由な慣性振動を表示します。|Calculate the Coriolis parameter, inertial period and Rossby number, and display a free inertial oscillation.
放射発散度、放射収支、Wien則の波長、Planck分布を計算します。|Calculate radiant exitance, radiation balance, Wien peak wavelength and the Planck spectrum.
減衰振動を4次Runge–Kutta法で解き、解析解と比較します。|Solve a damped oscillation with fourth-order Runge–Kutta and compare it with the analytical solution.
相対湿度・液水基準 (%)|Relative humidity over liquid water (%)
条件を入力して計算してください。値は端末内で処理し、サーバーへ送信しません。|Enter the conditions and select Calculate. Values are processed on your device and are not sent to a server.
式・計算方法の参考：|Equations and methods:
MetPy 計算資料|MetPy calculation documentation
MIT 移流差分法|MIT advection schemes
NASA 黒体放射|NASA blackbody radiation
地上付近の湿り|Near-surface moisture
地上〜500 hPaの気温減率|Surface–500 hPa lapse rate
850 hPa付近の湿り|Moisture near 850 hPa
地上気温と露点温度から求めた簡易的な持ち上げ凝結高度です。雲の実際の底の高さとは一致しない場合があります。|A simplified lifting condensation level calculated from surface temperature and dew point. It may differ from the actual cloud base.
地上の露点温度が不足しているため、目安を算出できません。|Surface dew-point data is missing, so an estimate cannot be calculated.
地上または500 hPaの観測値が不足しているため、平均気温減率を算出できません。|Surface or 500 hPa observations are missing, so the mean lapse rate cannot be calculated.
地上から500 hPaまで、気温は高さとともに比較的急に下がっています。対流の発達しやすさをみるための基礎指標です。|Temperature falls relatively rapidly with height between the surface and 500 hPa. This is a basic indicator of conditions favorable for convection.
地上から500 hPaまでの気温の下がり方は緩やかです。鉛直方向の混合は起こりにくい傾向を示します。|Temperature decreases slowly between the surface and 500 hPa, suggesting less favorable conditions for vertical mixing.
地上から500 hPaまでの平均的な気温の下がり方です。周辺の湿りや風とあわせて確認します。|The average temperature decrease from the surface to 500 hPa. Read it together with moisture and wind information.
850 hPa付近の露点温度が不足しているため、湿りを数値化できません。|Dew-point data near 850 hPa is missing, so moisture cannot be quantified.
気温が0℃を横切る高度です。降水の相変化を考える際の参考値で、地上の降水種は下層の気温分布にも左右されます。|The height where temperature crosses 0°C. This helps assess precipitation phase changes; precipitation at the surface also depends on the temperature profile below.
観測範囲内に0℃を横切る層がないか、観測値が不足しています。|No 0°C crossing was found within the observed profile, or observations are missing.
今回の観測の隣り合う層では、0.5℃以上の明瞭な昇温層を検出していません。|No clear temperature increase of at least 0.5°C was detected between adjacent observed levels.
850・700・500 hPaの気温と850・700 hPaの露点温度から算出した対流性降水の目安です。単独で雷雨の有無を判断する指数ではありません。|An indicator of convective precipitation calculated from temperatures at 850, 700 and 500 hPa and dew points at 850 and 700 hPa. It cannot determine thunderstorm occurrence on its own.
850・700・500 hPaの気温または下層の露点温度が不足しています。|Temperature at 850, 700 or 500 hPa, or low-level dew-point data, is missing.
850 hPaの気温・露点温度と500 hPaの気温による経験指数です。地域・季節の背景場と合わせて読みます。|An empirical index using 850 hPa temperature and dew point and 500 hPa temperature. Interpret it in the regional and seasonal context.
850 hPaまたは地上から持ち上げた簡易 parcel と500 hPa環境気温の差です。正確なCAPE/CIN解析の代替ではありません。|The difference between a simplified parcel lifted from 850 hPa or the surface and its environment at 500 hPa. This does not replace a full CAPE/CIN analysis.
高層プロファイルに含まれる最大の風速です。ジェット気流の診断には周辺の高度・気圧面分布も確認してください。|The highest wind speed in this profile. To assess jet streams, also check surrounding height and pressure-level fields.
地上付近から指定深度までの風ベクトル差です。高度間に大きな欠測がある場合は計算しません。|The wind-vector difference from near the surface to the specified height. It is not calculated across large gaps in the profile.
観測プロファイルと簡易な地上 parcel を使った参考積算です。湿度欠測・観測間隔・混合層の扱いに制約があり、予報や警報の判断には使えません。|An illustrative integration using the observed profile and a simplified surface parcel. Missing humidity, vertical spacing and mixed-layer assumptions limit it; do not use it for forecast or warning decisions.
NOAA GFS 0.25°の最寄り格子点における解析時刻の数値モデルです。気温・相対湿度から露点温度を算出して表示しています。地点の実測値ではありません。|NOAA GFS 0.25° model analysis at the nearest grid point. Dew point is calculated from temperature and relative humidity. These are not station observations.
津波予報区|Tsunami forecast area
一覧を開くと気象庁から取得します。|Retrieved from JMA when you open the list.
AIを使用する回答は1人1日10回（日本時間9時リセット）。AIを使用しない回答は回数に含まず、上限到達後も利用できます。AI回答はサービス全体の無料利用枠にも制限されます。AIを呼び出した後の失敗も上限に含みます。会話は画面を閉じると消去します。一般的な避難行動を説明できます。河川の氾濫情報・自治体の避難指示・避難所の開設状況・安全な避難経路は取得していません。地震予知や独自の津波到達予測は行いません。|Up to 10 AI-powered answers per account per day, resetting at 09:00 JST. Answers that do not use AI are not counted and remain available after the limit. AI answers also depend on the shared free allocation. Failures after an AI call still count. Conversations are cleared when you close this screen. General evacuation actions can be explained. River flood bulletins, municipal evacuation orders, shelter opening status and safe routes are not retrieved. This chat does not predict earthquakes or calculate its own tsunami arrival times.
MeteoScopeは、公開データとオープンソースソフトウェア、ならびに情報を整備・提供する各機関の協力によって成り立っています。関係する皆さまに感謝します。|MeteoScope relies on public data, open-source software and the organizations that prepare and provide this information. We thank everyone involved.
、および本アプリで利用するオープンソースソフトウェアの開発者・貢献者に感謝します。|, and the developers and contributors of the open-source software used in this app.
クイズはMeteoScopeが独自に作成した学習用問題です。気象予報士試験の過去問題・解答例は転載していません。各問題の解説と一次資料を確認し、実際の防災判断は気象庁・自治体などの最新公式情報を優先してください。|These learning questions were created by MeteoScope. They do not reproduce past weather forecaster exam questions or model answers. Refer to the explanations and primary sources. For real safety decisions, prioritize the latest official information from JMA and local authorities.
気象庁・NASA・NOAAの公開資料をもとに、大気・気候・太陽・宇宙天気を、近接概念を見分けながら学べます。|Learn about the atmosphere, climate, the Sun and space weather using public JMA, NASA and NOAA materials, with explanations distinguishing related concepts.
地震・津波情報|Earthquake and tsunami information
現在、津波情報は発表されていません|No tsunami information is currently issued
津波情報を照合中|Cross-checking tsunami information
照合中|Cross-checking
Wolfx速報|Wolfx bulletin
Wolfxの速報を表示しています。気象庁XMLで照合中です。|Showing the Wolfx bulletin while cross-checking JMA XML.
新しい津波情報を気象庁XMLで照合中です。|Cross-checking a new tsunami bulletin with JMA XML.
津波予報の有効期限切れ|Tsunami forecast expired
津波情報を読み込み中|Loading tsunami information
受信待ち|Waiting for a bulletin
受信状況|Reception status
地震情報は|Earthquake reports are received through
衛星画像|Satellite imagery
で受信します。津波情報はP2P地震情報と|. Tsunami reports are received through P2P Quake and
から受信し、気象庁防災情報XMLで発表内容を照合・補完します。新着の詳細を取得中は照合中と表示します。地震の詳細・履歴にも気象庁XMLを使用します。|, then cross-checked and supplemented with JMA disaster-information XML. A status appears while we check a new bulletin. JMA XML is also used for earthquake details and history.
の配信画像を地図に重ねます。全球ではひまわりから見える範囲を球体に表示します。トゥルーカラー再現画像の出典は|imagery is overlaid on the map. The globe view shows the area visible from Himawari. True Color Reproduction imagery is credited to
から日本の施設を抽出しています。施設を選ぶと、|provides location data for ski resorts in Japan. Selecting a resort retrieves
経由でECMWF・NOAA・DWDの数値予報を取得します。グラフはモデルの格子点の値です。|forecasts from ECMWF, NOAA and DWD. The charts show model grid-point values.
から取得します。|.
取得：Wolfx|Retrieved via Wolfx
取得：気象庁XML|Retrieved via JMA XML
発表時刻未確認|Publication time unavailable
リアルタイム受信を確認中です。最後に受信した発表を表示しています。|Checking the real-time connection. Showing the last received bulletin.
津波情報が取り消されています。最新の発表を確認してください。|The tsunami bulletin has been withdrawn. Check the latest official information.
津波予報の有効期限を過ぎています。解除を意味しません。|The tsunami forecast has expired. This does not mean it has been lifted.
の公開情報・データを利用しています。個別の出典・利用条件は「情報出典・加工」に記載しています。|public information and data. Individual sources and terms are listed under Sources and processing.
を利用しています。色別標高図の海域部は海上保安庁海洋情報部の資料を使用して作成されています。|are used. Offshore elevation tint is based on materials from the Japan Coast Guard’s Hydrographic and Oceanographic Department.
地形には国土地理院の地理院タイルを使用します。色別標高図の海域部は海上保安庁海洋情報部の資料を使用して作成されています。|Terrain uses GSI Tiles. Offshore elevation tint is based on Japan Coast Guard hydrographic materials.
経由で取得します。P波・S波の円は震源時刻・深さとJMA2001走時表から算出した概算表示で、気象庁が発表した到達予想ではありません。仮定震源要素やPLUM法など、震源情報が不確かな場合は円を表示しません。通信遅延や欠測があり得るため、重要な判断では気象庁などの公式情報を確認してください。|feeds. P/S wave circles are estimates using origin time, depth and JMA2001 travel-time tables, not official JMA arrival forecasts. Circles are not displayed for uncertain source information, including assumed source parameters or PLUM. Delays or missing data can occur; confirm important information with official sources such as JMA.
現在の状況|Current conditions
発表・危険度|Alerts and risk
周辺の観測|Nearby observations
詳細を見る|View details
確認時刻|Checked at
確認が必要な情報があります|Some information needs checking
危険度の高い情報があります|High-risk information is present
危険度なし|No risk level reported
活動なし|No activity reported
活動度|Activity level
雷活動|Lightning activity
気象・河川|Weather and rivers
浸水害|Flooding
全国の直近|Latest nationwide
観測値のある最寄りの観測点|Nearest station with observations
位置情報はこの端末で照合し、保存しません。|Your location is matched on this device and is not stored.
一部の情報を更新できませんでした。取得済みの情報を表示しています。|Some information could not be updated. Showing the information already loaded.
発震機構|Focal mechanism
発震機構の情報源|Focal mechanism source
発震機構の公開一覧 ↗|Published focal mechanisms ↗
初動発震機構解|First-motion solution
USGS モーメントテンソル解|USGS moment tensor solution
CMT解|CMT solution
節面の角度（°）|Nodal plane angles (°)
節面|Plane
走向|Strike
傾斜|Dip
すべり角|Rake
気象庁の詳細・原図を開く ↗|JMA details and original figure ↗
USGSの解析結果を開く ↗|USGS analysis ↗
解析結果を確認しています…|Checking analysis results…
一致する解析結果は公開されていません。|No matching analysis has been published.
公開一覧に一致する解析結果がありません。未掲載・公開対象外の場合があります。|No matching result was found in the public index. It may not have been published or may be outside the publication scope.
近い時刻・位置に複数の解析結果があり、自動照合できません。|Multiple results have similar times and locations, so automatic matching is not possible.
取得できませんでした。時間をおいて再試行してください。|Could not retrieve the information. Try again later.
図を読み込めません。気象庁の詳細ページをご確認ください。|Could not load the figure. See JMA’s details page.
図を描画できません。節面の角度をご確認ください。|Could not draw the figure. Check the nodal plane angles.
この期間は確定CMTデータを表示しています。初動解の過去資料は対象外です。|This period shows finalized CMT solutions. Archived first-motion solutions are not included.
解析結果は機関ごとに異なり、未掲載・後日修正の場合があります。2つの節面だけでは実際の断層面は特定できません。|Solutions can differ between agencies and may be unavailable or revised later. The two nodal planes alone do not identify the actual fault plane.
高層観測|Upper-air observations
GFS地点モデル|GFS point model
NOAA GFS地点モデル|NOAA GFS point model
高層気象（アーリーアクセス）|Upper air (early access)
エマグラムを開く|Open emagram
同期高層解析ワークスペース|Upper-air analysis workspace
鉛直分布|Vertical profile
高層観測を再読み込み|Refresh upper-air observations
高層観測を読み込んでいます|Loading upper-air observations
高層観測を表示できません|Upper-air observations unavailable
気象庁の高層観測|JMA upper-air observations
気象庁の元データ ↗|JMA source data ↗
NOAA GFSの元データ ↗|NOAA GFS source data ↗
気象庁の観測データを確認中です|Checking JMA observations
GFS地点モデルを読み込んでいます|Loading GFS point model
初期時刻を確認中|Checking initialization time
日本周辺の地点選択地図|Location selector near Japan
GFS地点選択用の日本周辺地図|GFS location selector near Japan
エマグラムの表示切替|Emagram data source
全体表示|Reset map view
地点を拡大|Zoom to selection
風の層選択|Select wind layer
風の鉛直変化（hodograph）|Wind profile (hodograph)
風データなし|No wind data
気温・露点（エマグラム）|Temperature and dew point (emagram)
露点|Dew point
露点温度|Dew-point temperature
露点温度は欠測|Dew point missing
高度|Height
層厚|Layer thickness
観測範囲|Observation range
乾燥断熱線|Dry adiabats
湿潤断熱線|Moist adiabats
飽和混合比線|Saturation mixing-ratio lines
鉛直風 shear（0–1 / 0–6 km）|Wind shear (0–1 / 0–6 km)
雲底の目安（LCL）|Estimated cloud base (LCL)
0℃高度|Freezing level
K指数|K index
下層の逆転層|Low-level inversion
明瞭な逆転層なし|No clear inversion
算出できません|Cannot be calculated
解析メモ|Analysis notes
選択層に注釈を保存|Save note for selected layer
この端末に保存しました|Saved on this device
保存データを更新できませんでした|Could not update saved data
この観測の保存メモはありません。|There are no saved notes for this observation.
メモを書き出す|Export notes
この観測から読み取れること|Reading this observation
このモデルから読み取れること|Reading this model
このエマグラムから読み取れること|Reading this emagram
利用できる観測層をエマグラムに表示しています。|Available observation levels are shown on the emagram.
観測時点の鉛直分布に基づく目安です。予報や警報の判断には使用しません。|An indication based on the observed vertical profile. Do not use it to make forecast or warning decisions.
GFSの格子点予報に基づく目安です。地点の実況・警報の判断には使用しません。|An indication based on a GFS grid-point forecast. Do not use it to judge actual local conditions or warnings.
気象庁の高層観測データに接続できませんでした。時間をおいて再度お試しください。|Could not connect to JMA upper-air observations. Try again later.
NOAA GFSの地点モデルデータに接続できませんでした。時間をおいて再度お試しください。|Could not connect to NOAA GFS point-model data. Try again later.
エマグラムは試験提供中です。管理者に許可されたMeteoScopeアカウントでログインすると利用できます。|The emagram is an experimental feature. Sign in with a MeteoScope account authorized by the administrator.
地図をタップして地点を選択。最寄りのGFS 0.25°格子を表示します。|Tap the map to view the nearest GFS 0.25° grid point.
例：850 hPaの湿潤層と南西風の強まりに注目|Example: Note the moist layer at 850 hPa and strengthening southwesterly winds
U 東向き|U eastward
−U 西向き|−U westward
V 北向き|V northward
北|N
北北東|NNE
北東|NE
東北東|ENE
東|E
東南東|ESE
南東|SE
南南東|SSE
南|S
南南西|SSW
南西|SW
西南西|WSW
西|W
西北西|WNW
北西|NW
北北西|NNW
北部|Northern area
中部|Central area
南部|Southern area
東部|Eastern area
西部|Western area
北東部|Northeastern area
北西部|Northwestern area
南東部|Southeastern area
南西部|Southwestern area
東方|East
西方|West
南方|South
北方|North
トカラ列島近海|Near the Tokara Islands
トカラ列島|Tokara Islands
三陸沖|Off Sanriku
天気|Weather
天気分布|Outlook
天気分布予報|Weather distribution forecast
雲画像|Satellite
衛星|Satellite
地形|Terrain
地形表示|Terrain
地形の色|Terrain color
カラー|Color
グレー|Grayscale
地図のレイヤーメニューにある「地形」でON/OFFを切り替えます。|Use Terrain in the map layers menu to switch it on or off.
地形はOFFです。表示方法は保存され、次にONにしたときに適用されます。|Terrain is off. Your display preference is saved and will apply when terrain is enabled.
地形表示をONにする|Enable terrain
地形表示をOFFにする|Disable terrain
地形の濃さ|Terrain opacity
地形表示の濃さ|Terrain opacity
濃さ|Opacity
薄い|Low
濃い|High
標準|Standard
都道府県|Prefecture
変更|Change
分類|Category
年代|Period
並び順|Sort order
新しい順|Newest first
古い順|Oldest first
すべての年代|All periods
1950年より前|Before 1950
1950〜1999年|1950–1999
2000年以降|Since 2000
1週間|1 week
2週間|2 weeks
過去の地震|Past earthquakes
過去の地震検索|Earthquake history search
過去の地震検索要約|Earthquake history summary
発生時刻：|Time:
近傍検索|Nearby search
近傍条件を解除|Clear nearby filter
この震源の近傍を検索|Search near this epicenter
震源から半径50km以内を検索中|Searching within 50 km of the epicenter
震源近傍・震度3以上|Near epicenter · Intensity 3+
この条件で検索|Search
この条件で再検索|Search again
検索中|Searching
検索データを取得できませんでした|Could not load search results
過去の地震データを読み込み中です。|Loading earthquake history.
詳細パネルで検索条件を指定|Set search filters in the details panel
選択した過去地震の要約|Selected past earthquake
取得済み分には条件に一致する地震がありません。|No matching earthquakes in the loaded records.
条件に一致する地震はありません。|No earthquakes match these filters.
条件変更のため検索を中断しました。取得済み分を表示しています。|Search stopped because the filters changed. Showing records already loaded.
新しい地震から最大1,000件を表示しています。これより古い期間は未取得です。|Showing up to 1,000 earthquakes, newest first. Earlier records have not been loaded.
取得済み|Loaded
・検索中| · Searching
・未取得期間あり| · Some periods not loaded
件|items
データ|Data
対象|Target
対象選択|Select target
対象時刻|Target time
基準時刻|Reference time
予報期間|Forecast period
表示時刻|Display time
予測時刻|Forecast time
表示範囲|View area
最大規模|Largest magnitude
深さ中央値|Median depth
震源分布の主軸|Principal axis of epicenters
選択範囲の地震解析|Earthquakes in selected area
選択地震とプレート面の深さ断面|Earthquake and plate depth section
等深線を横切る方向|Across depth contours
近傍の収束境界から等深線を横切る方向|Across contours from the nearby convergent boundary
この断面ではプレート面との交点を確認できません。|No plate-surface intersection was found in this section.
内陸の浅い地震群のため、離れたプレート面の投影を省略しています。|The distant plate surface is not projected for this group of shallow inland earthquakes.
日付情報が不足しているため、日別推移を作成できません。|There is insufficient date information to show daily changes.
プレート面データを読み込み中です。|Loading plate-surface data.
プレート境界・等深線を表示|Show plate boundaries and depth contours
プレート境界：地図で非表示|Plate boundaries: hidden on map
地震レイヤー|Earthquake layers
津波浸水想定（都道府県）|Tsunami inundation (prefectures)
世界の地震|World earthquakes
発生から1時間以内（USGS）|Past hour (USGS)
発生から1時間超（USGS）|Older than one hour (USGS)
選択中の震央|Selected epicenter
地図レイヤー|Map layers
地図のレイヤー|Map layers
地図のレイヤーを選択|Choose map layers
地図のレイヤーを閉じる|Close map layers
観測時刻の雨雲|Radar at observation time
地震地図のレイヤー|Earthquake map layers
地震地図のレイヤーを選択|Choose earthquake layers
地震地図のレイヤーを閉じる|Close earthquake layers
震央の立体表示|3D hypocenters
プレート等深線のデータ元|Depth contour source
等深線のデータ|Contour data
気象研究所・弘瀬ほか|MRI · Hirose et al.
気象研究所データ（平面表示）の出典|MRI data source (2D only)
次の衛星画像に切り替え|Switch to the next satellite image type
衛星画像の表示|Satellite image display
全球|Full disk
日本周辺|Japan area
全球に切り替え|Switch to full disk
日本周辺に切り替え|Switch to the Japan area
天気分布予報の種類|Weather distribution layers
天気分布予報の種類を選択|Choose weather distribution layer
天気分布予報の種類を閉じる|Close weather distribution layers
重ねる情報|Overlays
降雪量|Snowfall
降雪なし|No snowfall
緊急地震速報|Earthquake Early Warning
地震シミュレーション|Earthquake simulation
地震シミュレーションを開く|Open earthquake simulation
シミュレーション|Simulation
検知待ち|Awaiting detection
参考最大|Reference max.
深発近似（学習用・異常震域は概算）|Educational deep approximation; anomalous intensity is approximate
深発近似データ未取得：震度推定なし|Deep approximation unavailable: intensity not estimated
任意震源|Custom epicenter
南海トラフ巨大地震|Nankai Trough megathrust scenario
南海トラフ地震（半割れ・東側）|Nankai Trough eastern-half scenario
南海トラフ地震（半割れ・西側）|Nankai Trough western-half scenario
千島海溝（十勝・根室沖）モデル|Kuril Trench scenario (off Tokachi and Nemuro)
日本海溝（三陸・日高沖）モデル|Japan Trench scenario (off Sanriku and Hidaka)
実際の地震ではありません|Not a real earthquake
実際のEEWを受信したためシミュレーションを終了しました。|Simulation ended because a real EEW was received.
最終報|Final report
取消報|Cancellation
取消|Cancelled
仮定震源要素|Assumed source parameters
通常方式・PLUM併用|Source estimation + PLUM
震源精度不明|Source accuracy unknown
予測震度未発表|Predicted intensity unavailable
1点検知|Single-station detection
1点検知と確認された速報|Confirmed single-station detection
M調査中|M under investigation
規模調査中|Magnitude under investigation
M不明|M unknown
M仮定値|M assumed
深さ調査中|Depth under investigation
深さ —|Depth —
津波調査中|Tsunami pending
深さ仮定値|Depth assumed
（仮定）|(assumed)
仮定震源|Assumed source
PLUM法|PLUM method
レベル法|Level method
IPF法・複数点|IPF · Multiple stations
EEW受信を再接続中|Reconnecting EEW feed
EEW自動フォーカス|EEW auto-focus
地震発生時に自動で移動|Automatically open Earthquakes
新しい地震情報や緊急地震速報を受信すると、地震タブに移動します。|Open the Earthquakes tab when a new earthquake report or early warning arrives.
EEW動作テスト|EEW test
震央分布・速報の表示|Epicenters and early warnings
ローカルEEW動作テストの種類|Local EEW test scenario
localhost専用・実際の発表ではありません|Localhost only · Not a real bulletin
1点→複数点（5秒後）|Single → Multiple stations (after 5 s)
仮定→通常震源（5秒後）|Assumed → Estimated source (after 5 s)
通常→PLUM併用（5秒後）|Source estimation → Mixed PLUM (after 5 s)
2件同時発生|Two simultaneous earthquakes
発表中の緊急地震速報|Received EEW reports
予想最大|Predicted max.
速報|Preliminary
活動変化|Activity change
参考情報|Reference
（加工済み）|(processed)
台風の大きさと強さ|Typhoon size and intensity
非常に強|Very strong
猛烈|Violent
期間ごとの見通し|Outlook by period
時間帯ごとの見通し|Outlook by time
日ごとの見通し|Daily outlook
1日・長時間の見通し|Daily and longer-range outlook
現在に最も近い予報|Forecast nearest the current time
現在の状態|Current state
平年最高|Normal high
平年最低|Normal low
マグニチュード|Magnitude
半径|Radius
増加|Increase
今日の|Today’s
昨日の|Yesterday’s
各時刻から遡った24時間の合計です。古い雨が集計範囲から外れると値が下がります。|A rolling 24-hour total ending at each time. Values decrease when older rain falls outside the period.
読み込み中|Loading
衛星観測|Satellite observation
気象庁でこの地震を確認|View this earthquake at JMA
時計表示モード|Clock mode
時計表示モードを開く|Open clock mode
時計表示モードを終了|Exit clock mode
全国天気・時計表示モード|National weather clock
終了|Exit
端末を横向きにすると表示を開始します|Rotate your device to landscape to start
今日の予報|Today’s forecast
3時間予報|3-hour forecast
現在地・予報|Local forecast
位置情報オフ|Location off
予報を取得できません|Forecast unavailable
予報取得中|Loading forecast
全国の予報を読み込んでいます|Loading national forecasts
地域を確認しています…|Checking the area…
Wolfx接続中|Wolfx connected
Wolfx未接続|Wolfx disconnected
Wolfx再接続中|Reconnecting to Wolfx
宇宙・気象クイズ|Space & weather quiz
宇宙・気象学クイズ|Space & weather quiz
宇宙・気象クイズを開く|Open space & weather quiz
大学生レベルの1,000問から10問に挑戦|Try 10 questions from 1,000 university-level questions
雲の分類図鑑|Cloud atlas
雲の分類図鑑を開く|Open cloud atlas
雲の形・構造・観測|Cloud forms, structure and observation
気象の数値計算|Weather calculations
数値計算|Calculations
気象の数値計算を開く|Open weather calculations
数値計算を閉じる|Close calculations
気象学・計算ワークスペース|Meteorological calculations
高層天気図リンク集|Upper-air charts
高層天気図リンク集を開く|Open upper-air charts
気象庁 高層天気図|JMA upper-air charts
気象庁 高層気象観測|JMA upper-air observations
エマグラム|Emagram
エマグラムを開く（アーリーアクセス）|Open emagram (early access)
エマグラム（アーリーアクセス）|Emagram (early access)
過去の保存用高層天気図と、現在の実況・予報天気図を探せます。|Find archived upper-air charts and current analysis and forecast charts.
気象庁の数値予報天気図をすべて見る|Browse all JMA model charts
週間・長期予報|Weekly and long-range
週間アンサンブル予想図|Weekly ensemble charts
週間予報支援図（アンサンブル）|Weekly ensemble guidance
日本 850hPa相当温位・風|Japan · 850 hPa equivalent potential temperature and wind
極東 850hPa・700hPa・500hPa|Far East · 850, 700 and 500 hPa
実況・解析|Analysis
短期・実況に近い予報|Short-range forecasts
中期予報|Medium-range forecasts
12・24時間予想（00UTC）|12 / 24-hour forecasts (00 UTC)
12〜48時間予想（00UTC）|12–48-hour forecasts (00 UTC)
24時間予想|24-hour forecast
72時間予想|72-hour forecast
120時間予想|120-hour forecast
防災情報まとめ|Safety overview
防災情報ダッシュボード|Safety overview
防災情報まとめを開く|Open safety overview
防災情報ダッシュボードを開く|Open safety overview
利用中の防災情報をまとめています。|A summary of the safety information you use.
各項目のリンクから、内閣府・気象庁・国土交通省の資料を確認できます。|Use the links to view materials from the Cabinet Office, JMA and MLIT.
災害の年表|Disaster timeline
災害年表|Disaster timeline
災害の年表を開く|Open disaster timeline
災害年表を閉じる|Close disaster timeline
災害の分類|Disaster category
災害名・地域・年代を検索|Search by disaster, area or year
災害名や地域を検索|Search disasters or areas
過去の気象災害|Past weather disasters
過去の災害事例|Past disaster cases
過去の気象災害を開く|Open past weather disasters
過去の災害事例を閉じる|Close past disaster cases
災害事例を検索|Search disaster cases
詳しい特徴|More characteristics
雲の形や高度を、写真と特徴から調べられます。雲の見た目だけでは天気や危険度を断定できません。|Use photos and features to identify clouds by shape and height. Cloud appearance alone cannot determine weather or risk.
一致する雲や分類がありません。|No matching clouds or categories.
地震・津波、火山、風水害、雪害の主な記録をたどれます。|Browse a selection of major earthquakes, tsunamis, volcanic events, floods, storms, and snow disasters.
絞り込みを解除|Reset filters
気象庁の公開事例から、当時の防災気象情報を確認できます。|Review the weather and disaster information JMA issued for selected cases.
再現する時刻（日本時間）|Time to review (JST)
災害名・年を検索|Search disasters or years
地震・津波|Earthquakes & tsunami
風水害|Storms & floods
雪害|Snow disasters
地震・津波、火山、風水害、雪害の主な記録を年代順に掲載しています。|Major records of earthquakes, tsunami, volcanic eruptions, storms, floods and snow disasters in chronological order.
すべての災害を網羅した一覧ではありません。|This list does not cover every disaster.
事例を開いて時刻を選ぶと、当時の防災気象情報を気象庁のページで確認できます。|Open a case and select a time to view the JMA information issued then.
気象庁が公開している事例のみ掲載しています。|Only cases published by JMA are included.
情報は気象庁の公開一覧から取得しています。メンテナンス中は公式ページをご利用ください。|Cases are retrieved from JMA’s public index. Use the official site during maintenance.
気象庁の公式ページを開く ↗|Open official JMA page ↗
先行機能|Early access
アカウント設定|Account settings
利用状態を更新|Refresh access status
許可済み|Allowed
ローカル開発|Local development
localhostでは先行機能を利用できます。|Early-access features are available on localhost.
アーリーアクセス機能です|Early-access feature
利用が許可されていません。|Access has not been granted.
このアカウントはアーリーアクセスを利用できます。|Early access is enabled for this account.
更新履歴|What’s new
更新履歴を読み込んでいます…|Loading update history…
日付ごとの機能追加・改善・修正|Release notes by date (in Japanese)
同意画面に戻る|Return to consent screen
技術基盤|Technology
気象・防災データ|Weather and safety data
国土地理院|Geospatial Information Authority of Japan
ESRIジャパン株式会社|Esri Japan Corporation
国土地理院の地理院タイル|GSI tiles
防災科学技術研究所（J-SHIS）|NIED (J-SHIS)
地震情報取得: P2P地震情報|Earthquake source: P2P Quake
緊急地震速報取得: Wolfx|EEW source: Wolfx
P2P地震情報 JSON API v2|P2P Quake JSON API v2
色別標高図と陰影起伏図|Elevation tint and hillshade
色別標高図・陰影起伏図は|Elevation tint and hillshade use
通常時の地震情報は|Earthquake information is received through
気象庁の緊急地震速報を|JMA Earthquake Early Warnings are received through
緊急地震速報とP波・S波の概算表示|EEW and estimated P/S wave circles
地震タブで速報の震源へ一度だけ移動します。移動中も地図を操作できます。|Move once to the EEW epicenter in the earthquake tab. You can still operate the map during movement.
地図右上の時刻表示の下にある「地形」でON/OFFを切り替えます。|Use Terrain in the map layers menu to switch it on or off.
台風情報の発表時刻の雨雲レーダを重ねる|Overlay radar from the typhoon bulletin’s issue time
防災チャット|Safety chat
防災チャット（先行機能）|Safety chat (early access)
気象・地震・津波についてAIに質問する|Ask AI about weather, earthquakes and tsunami
気象・地震・津波などの公開資料を参照するAIチャット|AI chat based on public sources for weather, earthquakes, tsunamis and more
AI · 先行機能|AI · Early access
このチャットについて|About this chat
チャットの使い方と利用条件|Chat help and limits
チャットを閉じる|Close chat
対象地域と回答言語を変更|Change area and response language
回答する言語 / Language|Response language
質問対象を確認・変更|Review or change the subject
対象の地震|Earthquake in this chat
対象の津波情報|Tsunami bulletin in this chat
対象を確認しています…|Checking the subject…
対象の情報を確認できません|Could not verify the selected information
対象の電文が見つかりません|No matching bulletin found
予報区の概要|Forecast area overview
質問|Question
質問する情報|Topic
質問と回答|Conversation
質問例|Suggested questions
回答の根拠となる気象庁の情報|JMA sources for this answer
メッセージを入力|Type a message
何に気をつければいい？|What should I watch out for?
地震について、何を知りたいですか？|What would you like to know about the earthquake?
津波の発表について質問できます|Ask about the tsunami bulletin
現在発表中の警報・注意報は？|What warnings and advisories are in effect?
現在の発表では、いつまで警戒が必要？|How long should I remain alert according to the current bulletin?
現在の発表で何に気をつければいい？|What should I watch out for in the current bulletin?
最新の地震の震源と規模は？|Where was the latest earthquake and how large was it?
選択した地震の震源と規模は？|Where was the selected earthquake and how large was it?
最新の地震の津波に関する発表は？|What does the latest earthquake bulletin say about tsunami?
選択した地震の津波に関する発表は？|What does the selected earthquake bulletin say about tsunami?
最新の津波情報の発表内容は？|What does the latest tsunami bulletin say?
選択した津波情報の発表内容は？|What does the selected tsunami bulletin say?
最新の津波情報の予想高さと到達時刻は？|What heights and arrival times are in the latest tsunami bulletin?
選択した津波情報の予想高さと到達時刻は？|What heights and arrival times are in the selected tsunami bulletin?
最新の津波情報は現在も有効？|Is the latest tsunami bulletin still valid?
選択した津波情報は現在も有効？|Is the selected tsunami bulletin still valid?
AIの回答です。重要な情報は公式発表で確認してください。|AI-generated answer. Confirm important information in official bulletins.
質問と会話をCloudflare Workers AIへ送信します。個人情報は入力しないでください。|Your question and recent conversation will be sent to Cloudflare Workers AI. Do not include personal information.
送信前に確認してください|Please confirm before sending
送信について確認済み|Sending consent confirmed
を確認しました。|has been reviewed.
AI送信の確認を変更|Review AI sending consent
プライバシーポリシー ↗|Privacy Policy ↗
気象庁の発表を確認 ↗|View JMA bulletins ↗
気象庁の情報を更新|Refresh JMA information
AI回答は準備中です。|AI answers are not configured yet.
利用状態を確認しています…|Checking access…
気象庁の情報を確認しています…|Checking JMA information…
気象庁の最新情報に基づいて回答を作成しています…|Preparing an answer using the latest JMA information…
AIによる説明 · Gemma 4|AI explanation · Gemma 4
あなた|You
チャットに接続できません。通信状態をご確認ください。|Cannot connect to chat. Check your connection.
チャットに接続できませんでした。|Could not connect to chat.
時間帯別の見通し・出典|Outlook by time and sources
時間帯別の見通しを取得できません。終了時刻は判断できません。|The time-based outlook is unavailable. An ending time cannot be determined.
取得できていません|Not available
時刻調査中|Time under investigation
（期限切れの資料）|(expired bulletin)
（解除・取消の資料）|(lifted or cancelled bulletin)
この情報は取り消されています。|This bulletin has been cancelled.
発表から時間が経った地震情報です。|This earthquake bulletin was issued some time ago.
この地震の津波に関するコメントは、この電文では確認できません。|No tsunami comment for this earthquake is available in this bulletin.
取得した気象庁の一覧に対象の電文がありません。地震や津波がないことを意味しません。|No matching bulletin was found in the retrieved JMA index. This does not mean there is no earthquake or tsunami.
例: 地図を動かしても一覧がすぐに読める状態を期待します|Example: I expect the list to remain readable after moving the map
アカウントを処理できませんでした。|The account request could not be completed.
ログアウトできませんでした。|Could not sign out.
読み込めませんでした。接続を確認して、もう一度開いてください。|Could not load. Check your connection and reopen this view.
文書を読み込めませんでした。接続を確認して、もう一度お試しください。|Could not load the document. Check your connection and try again.
送信しています…|Sending…
送信しました。受付状況はこの端末で30日間確認できます。|Sent. You can check its status on this device for 30 days.
手元の防災マップを開く|Open your disaster map
自治体のハザードマップなどをPDF・画像で表示できます。|View a local hazard map or another PDF or image.
選んだファイルはこの端末に保存されます。|The selected file is saved on this device.
ファイルを変更|Change file
ファイルを読み込み中...|Loading file...
保存したファイルを復元しています...|Restoring your saved file...
画像を表示しています。|Showing image.
過去の地震に最新情報を補完|Include recent earthquakes in historical searches
過去の地震検索で、気象庁の公開済み最新日の翌日から今日までをP2P地震情報で補完します。公開後は気象庁のデータを優先します。オフでは気象庁データのみを検索します。|Use P2P Quake from the day after JMA's latest published date through today. Replace with JMA data once published. Turn off to search JMA data only.
1919年〜今日・最新情報はP2Pで補完|1919 through today, supplemented with recent P2P Quake reports
P2P補完|P2P supplement
P2P地震情報で補完|Supplemented with P2P Quake reports
P2P地震情報を取得中です。|Loading recent P2P Quake reports.
P2P地震情報で補完しています。気象庁の公開後に置き換えます。|Supplemented with P2P Quake reports. Replaced with JMA data once published.
P2Pの最新情報を一部取得できませんでした。取得済み分を表示しています。|Some recent P2P reports could not be retrieved. Showing available data.
気象解説情報|Weather commentary
気象防災速報|Flash weather bulletins
府県|Prefecture
再読込|Refresh
すべての地域|All areas
現在地の地域を確認中…|Finding your area…
現在地の地域を特定できませんでした。|Could not determine your area.
現在地を取得すると、対象の地方・府県を表示します。|Use your location to find reports for your region and prefecture.
表示対象の速報はありません。|No bulletins to display.
現在地に対応する最近の発表はありません。|No recent reports for your area.
取得できる最近の発表はありません。|No recent reports are available.
一部の情報を取得できませんでした。最新の発表は気象庁で確認できます。|Some information could not be loaded. Check JMA for the latest reports.
発表を取得できませんでした。|Could not load reports.
気象庁の発表一覧 ↗|JMA bulletin list ↗
出典・気象庁 XML ↗|Source: JMA XML ↗
有効期限|Valid until
・訂正|· Correction
気象概況|Weather overview
補足事項|Additional information
突風|Wind gusts
降ひょう|Hail
発表本文は気象庁の日本語原文です。|The bulletin text is the original Japanese from JMA.
気象庁の英語版警報・注意報 ↗|JMA warnings and advisories in English ↗
防災AIチャット（アーリーアクセス）|Disaster AI Chat (early access)
防災AIチャット（先行機能）|Disaster AI Chat (early access)
防災AIチャットは、天気予報、早期注意情報、警報・注意報、地震・津波、アメダス、台風、火山、潮位、指定河川洪水予報など、MeteoScopeが取得する資料を説明・翻訳する補助機能です。雨雲・雷・衛星画像・キキクルは配信時刻を確認できます。河川の情報は、取得した指定河川洪水予報の範囲で回答します。|Disaster AI Chat helps explain and translate information retrieved by MeteoScope, including forecasts, early warning information, warnings and advisories, earthquakes, tsunamis, AMeDAS, typhoons, volcanoes, tides and designated river flood forecasts. It can check the publication times of radar, lightning, satellite imagery and Kikikuru risk maps. River answers are limited to the designated river flood forecasts retrieved by the app.
自治体の避難指示、避難所の開設状況、避難経路、天気図、高層観測、緊急地震速報は回答対象外です。警報の解除時刻、地震の発生、独自の津波到達時刻は予測しません。南海トラフ地震臨時情報などの公式ページには過去の発表も掲載されます。AIの回答には誤りが含まれる場合があるため、重要な判断では出典と発表時刻を確かめ、最新の公式情報をご利用ください。|The chat does not answer questions about municipal evacuation orders, shelter availability, evacuation routes, weather charts, upper-air observations or earthquake early warnings. It does not predict when warnings will be lifted, when earthquakes will occur or how long tsunamis will take to arrive. Official pages, including those for Nankai Trough Earthquake Extra Information, also show past bulletins. AI answers may contain errors. For important decisions, check the source and issue time and use the latest official information.
利用にはアカウントへのログイン、アーリーアクセスの利用許可、送信前の確認が必要です。AIを使う回答は1アカウントにつき1日10回までで、日本時間9時にリセットします。AIを呼び出さない回答は回数に含まず、AIの利用上限に達した後も利用できます。AIの処理を開始した後に失敗した場合も回数に含みます。サービス全体のAI利用枠に達した場合はAI回答の受付を停止します。個人情報、秘密情報、第三者の権利を侵害する内容は入力しないでください。|You must sign in, have early access permission and confirm before sending. Each account can receive up to 10 AI answers per day, resetting at 09:00 JST. Answers that do not call AI do not count and remain available after you reach the limit. Failures after AI processing begins count toward the limit. If the service-wide allowance is exhausted, AI requests stop. Do not enter personal or confidential information or content that infringes third-party rights.\u0020
本サービスは非公式の情報閲覧支援ツールです。通知は補助機能であり、到達時刻や到達そのものを保証しません。避難、安全、運行その他の重要な判断では、気象庁・自治体等の公式発表を確認してください。|This unofficial service helps users view information. Notifications are supplementary, and their delivery or timing is not guaranteed. For evacuation, safety, transport and other important decisions, check official announcements from JMA, local authorities and other official sources.
情報の出典と加工|Data sources and processing
出典：気象庁ホームページ・気象データ高度利用ポータルサイト。地震情報はP2P地震情報のリアルタイム配信と気象庁防災情報XMLを利用します。津波情報はP2P地震情報とWolfxを受信し、気象庁防災情報XMLで発表内容を照合・補完します。新着の内容を確認中の場合は、その旨を表示します。MeteoScopeは公開データをもとに区域照合、地図への重ね合わせ、配色変換、ランキング化を行います。表示はMeteoScopeによる加工結果であり、気象庁が作成・保証した画面ではありません。|Sources include the JMA website and its meteorological data portal. Earthquake information uses the P2P Quake live feed and JMA Disaster Information XML. Tsunami information is received from P2P Quake and Wolfx and cross-checked and supplemented with JMA XML. The app indicates when a new report is being checked. MeteoScope matches areas, overlays data on maps, applies colors and produces rankings using public data. These displays are produced by MeteoScope and are not created or guaranteed by JMA.
衛星画像とスキー場の数値予報|Satellite imagery and ski resort model forecasts
衛星表示は気象庁「ひまわり」の配信画像を使います。全球はひまわりから見える範囲です。トゥルーカラー再現画像の出典：|The satellite view uses JMA Himawari imagery. The full-disk view covers the area visible from Himawari. True-color imagery source: \u0020
アメダスのスキー場レイヤーは、11月から5月まで利用できるアーリーアクセス機能です。施設の位置には|The AMeDAS ski resort layer is an early access feature available from November through May. Resort locations use adapted data from\u0020
の加工データ（ODbL 1.0）を使用します。| (ODbL 1.0). MeteoScope uses\u0020
を通じてECMWF、NOAA、DWDの格子点の数値予報を取得し、気温・積雪深・風速などを表示します。値はモデルの格子点を表すもので、現地の積雪・雪質・営業状況の確認には各施設の案内をご利用ください。| to retrieve ECMWF, NOAA and DWD grid-point forecasts for temperature, snow depth, wind speed and other variables. Values represent model grid points. Check the resort's own information for local snow depth, snow conditions and operating status.
利用者による現在地の投稿|User reports of local conditions
現在地の天気、桜・紅葉・積雪の状況、体感、気温、危険情報、短文は利用者の投稿であり、気象庁・自治体・MeteoScopeが観測または確認した情報ではありません。投稿者はログイン中に自分の投稿を削除できます。投稿は12時間後に表示対象外となり、その後順次削除されます。投稿は緊急通報や安全判断には使用せず、公式情報と現地の状況を確認してください。虚偽、なりすまし、危険をあおる投稿、個人情報、URL、第三者の権利を侵害する内容、差別・脅迫・違法な内容を禁止します。|Reports about local weather, blossoms, autumn foliage, snow cover, perceived conditions, temperature, hazards and short messages are submitted by users. JMA, local authorities and MeteoScope do not observe or verify them. Signed-in users can delete their own posts. Posts stop appearing after 12 hours and are then deleted in due course. Do not use posts to report emergencies or make safety decisions. Check official information and local conditions. False statements, impersonation, posts encouraging dangerous behavior, personal information, URLs, infringement, discrimination, threats and unlawful content are prohibited.
サポート画面は、操作の相談、不具合報告、改善要望の受付を目的とし、緊急連絡や救助要請の窓口ではありません。緊急時は気象庁、自治体、警察・消防その他の適切な公式窓口へ連絡してください。|Support accepts questions about using the app, bug reports and suggestions. It does not handle emergency contacts or rescue requests. In an emergency, contact JMA, local authorities, police, fire services or another appropriate official channel.
送信内容はサポート対応と改善の確認に使用します。秘密鍵、パスワード、正確な住所その他の個人情報を入力しないでください。回答を希望する場合のみ任意でメールアドレスを入力でき、管理者がサポート回答の連絡先として使用します。対応状況は送信した端末でも確認できますが、端末内の受付履歴は送信から30日後に削除されます。|Submissions are used to provide support and evaluate improvements. Do not enter private keys, passwords, exact addresses or other personal information. If you want a reply, you may give an email address for the administrator to contact you. You can check the status on the device you submitted from. The local ticket history is deleted 30 days after submission.
利用上の注意|Important information
公開元の変更、通信障害、端末設定等により情報が遅延・欠落する場合があります。|Information may be delayed or missing due to provider changes, connectivity problems, device settings or other factors.
「最新性を確認できていません」と表示された情報は、公式サイトで最新発表を確認してください。|If the app cannot verify that information is current, check the official site for the latest announcement.
防災マップの自治体資料は、リンク先で最新版をご確認ください。自分のPDF・画像を開く場合は、利用に必要な権限をご確認ください。目印・メモは利用者が端末内で管理します。|Check the linked municipal source for the latest hazard map. Make sure you have permission to use any PDF or image you open. You manage markers and notes on your device.
アーリーアクセスは管理者が許可したMeteoScopeアカウントで利用できる開発中の機能です。予告なく内容の変更、提供の中断または終了を行う場合があります。|Early access features are in development and available to accounts approved by the administrator. They may change, be suspended or end without notice.
利用にあたって|Conditions of use
本サービスや情報提供元への過度な負荷、不正アクセス、機能の妨害、法令または第三者の権利を侵害する行為を禁止します。表示の正確性、完全性、即時性および継続性は保証されません。法令上認められる範囲で、利用または利用不能により生じた損害について開発者は責任を負いません。内容は必要に応じて変更する場合があります。|Excessive load on the service or its providers, unauthorized access, interference, unlawful conduct and infringement of third-party rights are prohibited. Accuracy, completeness, timeliness and continued availability are not guaranteed. To the extent permitted by law, the developer is not liable for damages caused by use of or inability to use the service. The content may change as needed.
防災クイズとランキング|Disaster preparedness quiz and rankings
クイズは学習用であり、資格認定や災害時の判断を代替しません。|The quiz is for learning and does not substitute for certification or decisions during a disaster.
共有ランキングへの参加は任意です。正解1問を1点として、日本時間の当日中に獲得した難易度別の合計得点、表示名、達成日を他の利用者へ公開します。|Participation in the shared rankings is optional. Each correct answer earns one point. The day's total for each difficulty, display name and date achieved are visible to other users. Dates are in JST.
ランキングは日本時間の日付ごとに更新され、前日以前のランキング記録は削除されます。|Rankings reset by date in JST. Records from prior days are deleted.
なりすまし、攻撃的な表示名、自動回答、サービス妨害その他の不正利用は禁止します。不正と判断した記録やアカウントは非表示・削除する場合があります。|Impersonation, offensive display names, automated answers, service disruption and other abuse are prohibited. Records or accounts found to be abusive may be hidden or removed.
通信障害や保守により記録されない場合があります。順位や記録の永続性を保証せず、賞品や金銭的価値はありません。|Scores may not be recorded during outages or maintenance. Rankings and records are not guaranteed to persist and have no prizes or monetary value.
気象庁ホームページ利用規約|JMA website terms of use
国土地理院・地理院タイル|Geospatial Information Authority of Japan (GSI Tiles)
J-SHIS主要活断層帯（防災科学技術研究所）|J-SHIS Major Active Fault Zones (NIED)
J-SHIS利用規約|J-SHIS terms of use
アーリーアクセスの利用が許可されたMeteoScopeアカウントで、天気予報、警報・注意報、地震・津波、アメダス、台風、指定河川洪水予報などについて質問できます。 質問すると、選択した市区町村、情報の種類、対象地震・津波予報区、回答言語、質問と直近の会話をMeteoScopeのAPIへ送信します。気象庁の値や解説から直接回答できる一部の質問ではAIを呼び出しません。AIを呼び出さない照会は、1日10回のAI回答の上限に含まれません。|A MeteoScope account with early access can ask about weather forecasts, warnings and advisories, earthquakes and tsunamis, AMeDAS, typhoons, designated river flood forecasts and more. When you ask a question, the app sends the selected municipality, information type, earthquake or tsunami forecast area, response language, question and recent conversation to the MeteoScope API. Some questions can be answered directly from JMA data or explanations without AI. These do not count toward the limit of 10 AI answers per day.
AIによる回答では、質問と直近の会話、選択内容に応じた公開資料をCloudflare Workers AI（Gemma 4）へ送信し、回答生成に使用します。端末の正確な位置、アカウントIDや認証情報は推論の入力に含めません。質問欄には住所、氏名、連絡先などの個人情報を入力しないでください。自動検査だけですべての個人情報を除去できるものではありません。|To generate AI answers, the question, recent conversation and relevant public sources are sent to Cloudflare Workers AI (Gemma 4). Exact device location, account IDs and credentials are excluded from inference inputs. Do not enter personal information such as addresses, names or contact details. Automated checks cannot remove all personal information.
質問・会話・回答の本文はMeteoScopeのデータベースや診断ログへ保存しません。会話は表示中の画面のメモリで保持し、閉じると消去します。AI回答の利用上限を管理するため、日付とアカウントIDから算出した識別子、回数、AI使用量、ランダムな予約IDと処理状態、当日の受付停止状態、更新時刻をCloudflare D1へ保存します。保存期間の目安は7日間で、その後の日次の初回AI利用時に古い記録を削除します。Cloudflareでの取扱いには、以下の方針が適用されます。|MeteoScope does not store question, conversation or answer text in its database or diagnostic logs. The conversation is held in memory while the screen is open and cleared when it closes. To enforce usage limits, Cloudflare D1 stores an identifier derived from the date and account ID, counts, AI usage, a random reservation ID and processing status, the daily suspension state and the last update time. Records are normally retained for about seven days. Older records are removed on the first AI use of a subsequent day. Cloudflare handles the data under the following policy.\u0020
Workers AIのデータ利用方針|Workers AI data usage policy
送信内容の取扱い（プライバシーポリシー）|How submissions are handled (Privacy Policy)
サポート|Support
MeteoScopeは気象庁その他の行政機関が提供する公式アプリではありません。広告目的の追跡、第三者広告SDK、データ販売は行いません。|MeteoScope is not an official app from JMA or another government agency. It does not track users for advertising, use third-party ad SDKs or sell data.
サーバーへ保存する情報|Information stored on servers
お知らせ通知を有効にした場合、管理者からの案内を届けるため、ブラウザのPush購読情報、登録・更新時刻と配信設定をCloudflare D1へ保存します。通知の購読情報に現在地、通知対象区域や警報状態は含めません。気象警報・地震・緊急地震速報のWebプッシュは配信しません。|If you enable announcement notifications, the browser push subscription, registration and update times, and delivery preferences are stored in Cloudflare D1 so the administrator can send notices. The subscription does not contain your location, notification areas or warning status. The app does not send weather warnings, earthquakes or earthquake early warnings as web push notifications.
MeteoScopeアカウントを作成すると、アカウントID、公開用表示名、ソルトと秘密のpepperを用いて処理したパスワードハッシュ、セッションのトークンをハッシュ化した値と有効期限、利用状況をCloudflare D1へ保存します。アーリーアクセス利用許可がある場合は、その許可状態も保存します。共有ランキングに参加した場合は、難易度、サーバー採点済み得点、当日合計得点、挑戦回数、達成時刻も保存します。平文パスワードは保存しません。ランキングでは表示名、難易度、当日の合計得点、達成日を公開し、内部のアカウントIDや日次アクティブ記録は公開しません。|When you create an account, Cloudflare D1 stores the account ID, public display name, a password hash processed with a salt and secret pepper, hashes of session tokens and their expiration times, and usage records. Early access permissions are also stored when applicable. If you join the shared rankings, the app stores difficulty, server-graded scores, the day's total scores, attempt counts and achievement times. Plaintext passwords are never stored. Rankings show the display name, difficulty, daily total score and achievement date. Internal account IDs and daily activity records are private.
アカウント情報でアイコン画像を登録した場合、端末で中央を正方形に切り抜き、縮小した画像をCloudflare D1へ保存します。元画像や位置情報などの画像メタデータは送信しません。アイコン画像はログイン中の本人のアカウント情報に表示します。投稿時に公開を選択した場合は、その時点の登録画像を投稿の有効期間中に表示します。投稿を削除したり、登録画像を変更・削除したりすると、投稿での画像の配信も終了します。表示名は設定から変更でき、ランキングと投稿にも反映されます。|If you register an account picture, the device crops the center to a square and downsizes it before storage in Cloudflare D1. Neither the original image nor metadata such as location is sent. The picture appears in your account details while signed in. If you choose to publish it with a post, the picture registered at the time is displayed for the life of that post. Deleting the post or changing or removing your picture stops it from being served with the post. You can change your display name in Settings. The change is reflected in rankings and posts.
ログイン済みのMeteoScopeアカウントで「現在地の様子」を投稿した場合、公開用表示名、選択した天気または桜・紅葉・積雪の状況、体感、任意の気温、選択式の危険情報、80文字以内の短文、地域名、約2km単位に丸めた位置、投稿・有効期限をCloudflare D1へ保存し、雨雲レーダー上で公開します。正確な位置は端末内で丸めてから送信し、写真は送信しません。短文にはURLや個人情報を入力しないよう案内し、URLを含む投稿は拒否します。アーリーアクセス認証の有無は投稿権限に影響しません。|If you post local conditions while signed in, Cloudflare D1 stores your public display name, selected weather or blossom, foliage or snow-cover condition, perceived conditions, optional temperature, selected hazard information, a message of up to 80 characters, area name, location rounded to roughly 2 km, and posting and expiration times. The post is public on the radar map. Exact location is rounded on your device before sending. Photos are not sent. The app asks you to omit URLs and personal information and rejects posts containing URLs. Early access status does not affect permission to post.
登録・ログイン・結果送信の濫用防止のため、送信元IPアドレスを秘密鍵で一方向変換した短期識別子と回数をレート制限期間だけ保存します。元のIPアドレスや変換用秘密鍵をD1へ保存しません。|To prevent abuse of registration, sign-in and result submission, we store a short-lived identifier derived from the originating IP address using a keyed one-way transformation, along with a count, for the rate-limiting period only. The IP address and secret key are not stored in D1.
サポート・ご意見を送信した場合、入力本文、分類、対象機能、任意の期待する結果、表示中のタブ、配色、表示言語、表示サイズ、送信時刻、受付番号および対応状況をCloudflare D1へ保存します。フォームは位置情報、氏名、住所、端末識別情報を自動で収集しません。回答を希望して任意入力されたメールアドレスは、管理者がサポート回答を行う連絡先としてのみ保存・使用します。メールアドレスや入力本文を、公開の受付状況APIから返すことはありません。|When you submit feedback or a support request, Cloudflare D1 stores your message, category, feature, optional expected result, active tab, theme, language, display size, submission time, ticket number and status. The form does not automatically collect location, name, address or device identifiers. If you optionally provide an email address for a reply, it is stored and used only so the administrator can respond. The public ticket-status API does not return the email address or submission text.
位置情報と端末内の情報|Location and information stored on your device
位置情報を許可すると、端末から取得した緯度経度を使って現在地の表示や市区町村の照合を行います。標高を参照する機能では、現在地に対応するタイル番号で国土地理院の標高タイルを取得します。「現在地の様子」を投稿するときは、位置を端末で約2km単位に丸めて送信します。|If you grant location access, latitude and longitude obtained from your device are used to show your location and identify the municipality. Features that use elevation request the corresponding GSI elevation tile by tile number. When posting local conditions, the device rounds your location to roughly 2 km before sending it.
高層気象のGFS地点モデルを利用すると、地図で選んだ地点を0.25度格子に丸めた緯度経度をMeteoScopeのAPIへ送信します。スキー場の数値予報を開くと、選んだ施設の代表点の座標とモデル名をブラウザからOpen-Meteoへ送信します。Open-Meteoの無料APIでは、座標を含む場合がある通信ログを90日間保持すると案内しています。|When you use the upper-air GFS point model, the selected map location is rounded to a 0.25° grid and sent to the MeteoScope API. Opening a ski resort forecast sends the resort's representative coordinates and model name from the browser to Open-Meteo. Open-Meteo states that its free API retains communication logs, which may include coordinates, for 90 days.\u0020
Open-Meteoの利用条件とプライバシー|Open-Meteo terms and privacy
利用規約とプライバシーポリシーへの同意状態、配色や表示言語、マイエリアなどの設定はブラウザに保存します。ログインの維持にはCookieを使用し、GitHub Pages版では認証用トークンをタブのセッションストレージにも保存します。|The browser stores acceptance of the Terms of Use and Privacy Policy, theme, language, saved areas and other preferences. Cookies keep you signed in. The GitHub Pages version also stores the authentication token in the tab's session storage.
防災マップで選んだPDF・画像とファイル情報、追加した目印・メモはブラウザの端末内ストレージに保存します。ファイルやメモをMeteoScopeのサーバーへ送信する処理はありません。現在の資料を「表示を解除」すると、そのファイルと目印を端末から削除します。|PDFs, images, file details, markers and notes added in Hazard Maps are stored in your browser on your device. Files and notes are not sent to MeteoScope servers. Clearing the current document removes the file and markers from the device.
外部送信先|External recipients
Cloudflareは、Web配信、API処理、アカウント・投稿などの保存と、AI回答の生成に使用します。|Cloudflare is used for web delivery, API processing, storage of accounts and posts, and AI answer generation.
ブラウザ・OSのPush配信サービスは、お知らせ通知を届けるために使用します。|Browser and OS push services deliver announcement notifications.
気象庁、国土地理院、P2P地震情報、Wolfx、USGS、Open-Meteoなどへ、表示に必要な公開データを取得するために接続します。ブラウザから直接接続する場合、IPアドレスやリクエスト内容が接続先に伝わります。|MeteoScope connects to JMA, GSI, P2P Quake, Wolfx, USGS, Open-Meteo and other providers to retrieve public data. When your browser connects directly, the provider receives your IP address and request details.
防災マップの自治体資料や検索リンクなどを開くと、その外部サイトに移動します。検索リンクを選ぶと、選択した自治体・災害の種類を含む検索語が検索サービスに送信されます。リンク先での情報の取扱いは各サイトの方針をご確認ください。|Municipal hazard-map documents and search links open external sites. Selecting a search link sends search terms, including the municipality and hazard type, to the search service. Check each site's policy for how it handles information.
保持期間と削除|Retention and deletion
投稿者はログイン中に地図上の自分の投稿を削除できます。削除した投稿は公開表示とD1から取り除きます。|Signed-in users can delete their own posts from the map. Deleted posts are removed from public display and from D1.
Web版のPush購読情報は通知を有効にしている間保持し、通知をOFFにした場合または配信サービスから無効と判定された場合に削除します。現在地の様子の投稿は12時間で表示対象外となり、定期処理でD1から順次削除します。投稿回数の日次カウンターは2日で削除します。サポート・ご意見は新しい250件を上限として保持し、上限を超えた最も古い内容から削除します。メールアドレスも同じ保持期間です。管理者が削除したサポート履歴は、入力本文・メールアドレスを含めてCloudflare D1から削除します。端末には受付番号、分類、対象機能、対応状況および管理者からの案内だけを最大8件、送信から30日間保存し、期限後の次回表示または状況更新時に削除します。ブラウザのサイトデータ削除でも直ちに消去できます。MeteoScopeアカウントは利用者がWebアプリ内の「アカウントと記録を削除」を実行するまで保持します。公開ランキング記録は日本時間の日付ごとに更新し、前日以前の行をD1から日次削除します。個々の非公開クイズ挑戦履歴は既定で15日、日次アクティブ記録は90日で自動削除します。アイコン画像はアカウント情報から削除できます。アカウント削除時にはアイコン画像、現在地の投稿、セッション、出題情報、挑戦履歴、当日ランキング、日次アクティブ記録を削除します。期限切れセッションと出題情報、期限切れレート制限識別子も削除対象です。|Web push subscriptions are retained while notifications are enabled and removed if disabled or deemed invalid by the provider. Local condition posts stop appearing after 12 hours and are periodically deleted from D1. Daily posting counters are deleted after two days. We retain up to the 250 newest support submissions, deleting the oldest entries above the limit. Email addresses follow the same retention rules. Support records deleted by the administrator, including messages and email addresses, are removed from Cloudflare D1. The device keeps only the ticket number, category, feature, status and administrator notices for up to eight tickets for 30 days after submission. Expired records are cleared the next time the view opens or the status is refreshed. Clearing browser site data removes them immediately. Accounts are retained until the user selects “Delete account and records” in the web app. Public rankings reset each day in JST and earlier rows are deleted daily from D1. Private quiz attempt records are automatically deleted after 15 days by default, and daily activity records after 90 days. You can remove your picture in account settings. Deleting your account removes your picture, local posts, sessions, quiz question records, attempts, current-day rankings and daily activity records. Expired sessions, quiz question records and rate-limiting identifiers are also subject to deletion.
利用者の選択|Your choices
通知、位置情報、MeteoScopeアカウント作成は任意です。許可・登録しなくても主要な気象情報とクイズを利用できます。MeteoScopeアカウントはWebアプリ内で削除できます。削除に関する問題は|Notifications, location access and creating a MeteoScope account are optional. Core weather information and the quiz are available without granting permissions or registering. You can delete an account in the web app. For help with deletion, contact\u0020
から連絡してください。個人情報の取扱いや開示・訂正・削除等のご相談もサポートから受け付けます。秘密鍵、パスワードを公開フォームへ記載しないでください。|. Support also handles questions about personal information and requests for access, correction or deletion. Do not enter private keys or passwords in public forms.
`.trim().split("\n").map((line) => line.split("|"));

export const UI_EN_TRANSLATIONS = new Map(UI_EN_ENTRIES);

export const COMPACT_EN_TRANSLATIONS = new Map(Object.entries({
  "雨雲": "Radar", "天気分布": "Outlook", "天気図": "Charts", "雲画像": "Clouds", "衛星": "Satellite", "雷": "Lightning",
  "最近の地震": "Recent", "震央分布": "Epicenters", "過去の地震": "History",
  "気象庁": "JMA", "発表": "Alerts", "早期": "Outlook", "キキクル": "Risk maps", "河川": "Rivers"
}));

export const CLOCK_EN_TRANSLATIONS = new Map(Object.entries({ "今日の予報": "Today", "3時間予報": "3h forecast", "現在地・予報": "Local forecast" }));
