const DIRECTIONS = new Map(Object.entries({
  n: "北", nne: "北北東", ne: "北東", ene: "東北東", e: "東", ese: "東南東", se: "南東", sse: "南南東",
  s: "南", ssw: "南南西", sw: "南西", wsw: "西南西", w: "西", wnw: "西北西", nw: "北西", nnw: "北北西",
  north: "北", east: "東", south: "南", west: "西", northeast: "北東", southeast: "南東", southwest: "南西", northwest: "北西"
}));

const COUNTRY_ALIASES = {
  turkey: "TR", "timor leste": "TL", "east timor": "TL", "russian federation": "RU", "viet nam": "VN",
  "republic of korea": "KR", "kyrgyz republic": "KG", "czech republic": "CZ", "the philippines": "PH",
  "u.s. virgin islands": "VI", "united states virgin islands": "VI", "federated states of micronesia": "FM",
  "saint helena": "SH", "democratic republic of the congo": "CD", "burma (myanmar)": "MM", mx: "MX"
};

// USGS uses both USPS abbreviations and full state names as trailing qualifiers.
// https://pe.usps.com/text/pub28/28apb.htm
const US_STATES = {
  AK: ["Alaska", "アラスカ州"], AL: ["Alabama", "アラバマ州"],
  AR: ["Arkansas", "アーカンソー州"], AZ: ["Arizona", "アリゾナ州"],
  CA: ["California", "カリフォルニア州"], CO: ["Colorado", "コロラド州"],
  CT: ["Connecticut", "コネチカット州"], DC: ["District of Columbia", "コロンビア特別区"],
  DE: ["Delaware", "デラウェア州"], FL: ["Florida", "フロリダ州"],
  GA: ["Georgia", "ジョージア州"], HI: ["Hawaii", "ハワイ州"],
  IA: ["Iowa", "アイオワ州"], ID: ["Idaho", "アイダホ州"],
  IL: ["Illinois", "イリノイ州"], IN: ["Indiana", "インディアナ州"],
  KS: ["Kansas", "カンザス州"], KY: ["Kentucky", "ケンタッキー州"],
  LA: ["Louisiana", "ルイジアナ州"], MA: ["Massachusetts", "マサチューセッツ州"],
  MD: ["Maryland", "メリーランド州"], ME: ["Maine", "メイン州"],
  MI: ["Michigan", "ミシガン州"], MN: ["Minnesota", "ミネソタ州"],
  MO: ["Missouri", "ミズーリ州"], MS: ["Mississippi", "ミシシッピ州"],
  MT: ["Montana", "モンタナ州"], NC: ["North Carolina", "ノースカロライナ州"],
  ND: ["North Dakota", "ノースダコタ州"], NE: ["Nebraska", "ネブラスカ州"],
  NH: ["New Hampshire", "ニューハンプシャー州"], NJ: ["New Jersey", "ニュージャージー州"],
  NM: ["New Mexico", "ニューメキシコ州"], NV: ["Nevada", "ネバダ州"],
  NY: ["New York", "ニューヨーク州"], OH: ["Ohio", "オハイオ州"],
  OK: ["Oklahoma", "オクラホマ州"], OR: ["Oregon", "オレゴン州"],
  PA: ["Pennsylvania", "ペンシルベニア州"], RI: ["Rhode Island", "ロードアイランド州"],
  SC: ["South Carolina", "サウスカロライナ州"], SD: ["South Dakota", "サウスダコタ州"],
  TN: ["Tennessee", "テネシー州"], TX: ["Texas", "テキサス州"],
  UT: ["Utah", "ユタ州"], VA: ["Virginia", "バージニア州"],
  VT: ["Vermont", "バーモント州"], WA: ["Washington", "ワシントン州"],
  WI: ["Wisconsin", "ウィスコンシン州"], WV: ["West Virginia", "ウェストバージニア州"],
  WY: ["Wyoming", "ワイオミング州"]
};
const usStatesByName = new Map(Object.entries(US_STATES).map(([code, [name, ja]]) =>
  [normalizeWorldPlaceKey(name), { code: "US", subdivision: `US-${code}`, ja }]));

const REGIONS = new Map(Object.entries({
  "aleutian islands": "アリューシャン列島",
  "balleny islands": "バレニー諸島",
  "banda sea": "バンダ海",
  "bonin islands": "小笠原諸島",
  "carlsberg ridge": "カールスバーグ海嶺",
  "easter island": "イースター島",
  "east pacific rise": "東太平洋海膨",
  "fiji islands": "フィジー諸島",
  "franz josef land": "フランツ・ヨーゼフ諸島",
  "galapagos triple junction": "ガラパゴス三重点",
  "indian antarctic ridge": "インド洋南極海嶺",
  "indian ocean": "インド洋",
  "izu islands": "伊豆諸島",
  "kermadec islands": "ケルマデック諸島",
  "loyalty islands": "ロイヤルティ諸島",
  "macquarie island": "マッコーリー島",
  "mariana islands": "マリアナ諸島",
  "mauritius reunion": "モーリシャス・レユニオン",
  "mid atlantic ridge": "大西洋中央海嶺",
  "mid indian ridge": "中央インド洋海嶺",
  "owen fracture zone": "オーウェン断裂帯",
  "pacific antarctic ridge": "太平洋南極海嶺",
  "pacific ocean": "太平洋",
  "reykjanes ridge": "レイキャネス海嶺",
  "revilla gigedo islands": "レビジャヒヘド諸島",
  "revillagigedo islands": "レビジャヒヘド諸島",
  "ryukyu islands": "琉球諸島",
  "sea of okhotsk": "オホーツク海",
  "severnaya zemlya": "セヴェルナヤ・ゼムリャ諸島",
  "south georgia island": "サウスジョージア島",
  "south sandwich islands": "サウスサンドウィッチ諸島",
  "southeast indian ridge": "南東インド洋海嶺",
  "southwest indian ridge": "南西インド洋海嶺",
  "sumatra": "スマトラ島",
  "volcano islands": "火山列島",
  "west chile rise": "西チリ海膨"
}));

const REGION_PARTS = new Map(Object.entries({
  north: "北部", northern: "北部", east: "東部", eastern: "東部",
  south: "南部", southern: "南部", west: "西部", western: "西部",
  central: "中央部", "east central": "中東部", "west central": "中西部"
}));

// USGS reference places missing from Natural Earth, scoped by country or subdivision.
const SUPPLEMENTAL_NAMES = new Map([
  ["AF/jurm", "ジュルム"],
  ["AF/parun", "パルン"],
  ["AR/albardon", "アルバルドン"],
  ["AR/calingasta", "カリンガスタ"],
  ["AR/el aguilar", "エル・アギラル"],
  ["BO/yacuiba", "ヤクイバ"],
  ["CD/mwene ditu", "ムウェネ・ディトゥ"],
  ["CL/aisen", "アイセン"], // IDE-JETRO: https://www.ide.go.jp/library/Japanese/Publish/Reports/InterimReport/2012/pdf/C08_ch5.pdf
  ["CL/camina", "カミニャ"],
  ["CL/huara", "ウアラ"],
  ["CL/ollague", "オジャグエ"],
  ["CN/gaoyou", "高郵"],
  ["CN/nagqu", "那曲"],
  ["CN/weining", "威寧"],
  ["CN/xunchang", "巡場"],
  ["CN/yanglong", "央隆"],
  ["CO/chaparral", "チャパラル"],
  ["ET/metahara", "メタハラ"],
  ["FJ/levuka", "レブカ"],
  ["FM/colonia", "コロニア"],
  ["FM/state of yap", "ヤップ州"],
  ["GR/ierapetra", "イエラペトラ"],
  ["GR/koroni", "コロニ"],
  ["GR/moires", "ミレス"],
  ["GR/palekastro", "パレカストロ"],
  ["GU/merizo village", "メリッソ"], // Guam Visitors Bureau: https://www.visitguam.jp/weekly/post/merizopier/
  ["GU/piti village", "ピティ"], // Guam Visitors Bureau: https://www.visitguam.jp/chamorro-culture/villages/piti/
  ["GU/yigo village", "ジーゴ"],
  ["ID/abepura", "アベプラ"],
  ["ID/bitung", "ビトゥン"], // JICA: https://openjicareport.jica.go.jp/pdf/12380846.pdf
  ["ID/blangpidie", "ブランピディ"],
  ["ID/fakfak", "ファクファク"],
  ["ID/fef", "フェフ"],
  ["ID/java", "ジャワ島"],
  ["ID/kepulauan babar", "ババル諸島"], // WWF Indonesia: https://www.wwf.id/en/blog/babar-islands-maluku-officially-managed-conservation-area
  ["ID/labuan lombok", "ラブアンロンボク"],
  ["ID/labuha", "ラブハ"],
  ["ID/masohi", "マソヒ"],
  ["ID/modisi", "モディシ"], // Indonesia Ministry of Tourism: https://jadesta.kemenpar.go.id/desa/modisi_
  ["ID/pulau pulau tanimbar", "タニンバル諸島"],
  ["ID/sabang", "サバン"],
  ["ID/taliwang", "タリワン"], // TUFS: https://www.aa.tufs.ac.jp/~asako/Sumbawa/01Introduction.pdf
  ["ID/teluk dalam", "テルクダラム"],
  ["ID/tobelo", "トベロ"], // MOFA: https://www.mofa.go.jp/mofaj/gaiko/oda/shimin/oda_ngo/shien/05_saigai/pdfs/05_saigai_03.pdf
  ["ID/tomohon", "トモホン"],
  ["ID/tual", "トゥアル"],
  ["IN/mangan", "マンガン"], // District of Mangan: https://mangan.nic.in/mangan-sub-division/
  ["IN/pipalkoti", "ピパルコティ"],
  ["IN/thang", "タン"], // Ladakh administration: https://ladakh.gov.in/border-villages-at-the-heart-of-govt-of-indias-priorities-lg-kavinder-gupta/
  ["IR/kuh sefid", "クーフ・セフィード"],
  ["IR/qarah zia' od din", "カラ・ズィヤーオッディーン"],
  ["IT/malfa", "マルファ"],
  ["JP/anamizu", "穴水"],
  ["JP/hasaki", "波崎"],
  ["JP/miyako", "宮古"],
  ["JP/narutō", "成東"], // The macron distinguishes Narutō (Sammu) from Naruto.
  ["JP/noda", "のだ"],
  ["JP/onagawa cho", "女川町"],
  ["JP/ryotsu minato", "両津港"],
  ["JP/shima", "しま"],
  ["JP/shinshiro", "新城"],
  ["JP/soma", "相馬"],
  ["JP/takahagi", "高萩"],
  ["JP/tateyama", "たてやま"],
  ["JP/tsunagi", "つなぎ"],
  ["JP/wadomari", "和泊"],
  ["JP/yonakuni", "与那国"],
  ["JP/yudomari", "湯泊"],
  ["KG/kyzyl eshme", "クズル・エシュメ"],
  ["MM/mawlaik", "モーライク"],
  ["MP/pagan", "パガン島"],
  ["MP/san jose village", "サンホセ村"],
  ["MU/port mathurin", "ポート・マチュリン"],
  ["MX/b.c.", "バハ・カリフォルニア州"],
  ["MX/delta", "デルタ"],
  ["MX/puerto madero", "プエルトマデーロ"], // City of Yokohama: https://www.city.yokohama.lg.jp/city-info/yokohamashi/yokohamako/kkihon/tokei/link.files/PortCodeBookAll2025-04.pdf
  ["MX/santa gertrudis miramar", "サンタ・ヘルトルディス・ミラマル"],
  ["NA/khorixas", "コリハス"], // JICA: https://world-diary.jica.go.jp/JICA_Namibia/life/post_3.php
  ["NC/tadine", "タディン"],
  ["NI/masachapa", "マサチャパ"],
  ["NZ/hicks bay", "ヒックスベイ"], // National Library of New Zealand: https://natlib.govt.nz/records/22602004
  ["NZ/oxford", "オックスフォード"],
  ["PA/bayano", "バヤノ"],
  ["PA/la colorada", "ラ・コロラダ"],
  ["PA/la tronosa", "ラ・トロノサ"], // Panama MIDA: https://mida.gob.pa/2026/10/19/mida-en-los-santos-fortalece-su-labor-solidaria-en-apoyo-a-las-familias-damnificadas/
  ["PA/oria arriba", "オリア・アリバ"],
  ["PA/pedasi", "ペダシ"],
  ["PA/rio grande", "リオ・グランデ"],
  ["PE/carhuamayo", "カルワマヨ"], // Municipality of Carhuamayo: https://www.gob.pe/institucion/municarhuamayo/normas-legales/6676131
  ["PE/changuillo", "チャンギージョ"],
  ["PE/lagunas", "ラグナス"],
  ["PE/san juan", "サン・フアン"], // Municipality of Marcona: https://www.gob.pe/74417-turismo-en-marcona
  ["PG/finschhafen", "フィンシュハーフェン"], // JICA: https://openjicareport.jica.go.jp/pdf/11684826_02.pdf
  ["PG/kokopo", "ココポ"], // JICA: https://www.jica.go.jp/information/press/2026/20260917_11.html
  ["PG/panguna", "パングナ"],
  ["PH/balangonan", "バランゴナン"],
  ["PH/barcelona", "バルセロナ"],
  ["PH/basco", "バスコ"],
  ["PH/cabatuan", "カバトゥアン"], // Iloilo Province: https://iloilo.gov.ph/index.php/en/node/152
  ["PH/gadung", "ガドゥン"],
  ["PH/kinablangan", "キナブランガン"],
  ["PH/pondaguitan", "ポンダギタン"],
  ["PH/santa rita", "サンタ・リタ"],
  ["PH/sarangani", "サランガニ"], // Davao Occidental Province: https://davaooccidental.gov.ph/municipalities-sarangani/
  ["PH/tagbina", "タグビナ"],
  ["PH/union", "ユニオン"],
  ["PW/tobi village", "トビ村"], // Palau MHRCTD: https://ministryofhrctd.pw/wp-content/uploads/2023/09/Cultural-Site-Stamp-Description.pdf
  ["RO/comandau", "コマンダウ"],
  ["RU/kuril'sk", "クリリスク"],
  ["RU/ozernovskiy", "オゼルノフスキー"],
  ["RU/severo kuril'sk", "セベロクリリスク"], // JMA: https://www.data.jma.go.jp/asahikawa/shosai/jisin/kaisetsu_file/150917kaisetsu1.pdf
  ["RU/tyrma", "ティルマ"], // TUAT: https://tuat.repo.nii.ac.jp/record/1953/files/202103TashiroYuto_F.pdf
  ["RU/vilyuchinsk", "ヴィリュチンスク"], // RECNA: https://www.recna.nagasaki-u.ac.jp/recna/nuclear1/nuclear_list_bn/nuclear_list_201408/russia201408
  ["RU/yelizovo", "エリゾボ"], // JETRO: https://www.jetro.go.jp/biznews/2018/08/71530dffc03d3923.html
  ["SB/auki", "アウキ"], // JICA: https://www.jica.go.jp/oda/project/0961790/
  ["SB/kirakira", "キラキラ"],
  ["SH/georgetown", "ジョージタウン"], // Ascension Island Government: https://www.ascension.gov.ac/travel-by-sea
  ["SV/la libertad", "ラ・リベルタ"],
  ["TJ/karakenja", "カラケンジャ"],
  ["TL/lospalos", "ロスパロス"], // Government of Timor-Leste: https://timor-leste.gov.tl/?lang=en&p=46472
  ["TO/hihifo", "ヒヒフォ"],
  ["TO/houma", "ホウマ"], // JICA: https://www.jica.go.jp/Resource/hiroba/news/notice/2019/jhqv8b00000654yb-att/jhqv8b000006550x.pdf
  ["TO/pangai", "パンガイ"],
  ["TR/aladag", "アラダー"],
  ["TR/guvercinlik", "ギュヴェルジンリク"], // Turkish Ministry of Agriculture and Forestry: https://ekotaban.tarimorman.gov.tr/alan/281
  ["TW/hengchun", "恒春"], // Taiwan Tourism Administration: https://jp.taiwan.net.tw/m1.aspx?sNo=0024086
  ["TW/jiufen", "九份"],
  ["TZ/ikungi", "イクンギ"],
  ["TZ/kilimatinde", "キリマティンデ"],
  ["TZ/masumbwe", "マスンブウェ"],
  ["US-AK/atka", "アトカ"],
  ["US-AK/attu station", "アッツ・ステーション"], // US Census and Agency for Cultural Affairs, Attu: https://www.bunka.go.jp/kokugo_nihongo/sisaku/joho/joho/sisaku/enkaku/pdf/07_024.pdf
  ["US-AK/false pass", "フォールスパス"],
  ["US-CA/manhattan beach", "マンハッタンビーチ"], // Discover Los Angeles: https://www.discoverlosangeles.com/jp/the-best-beaches-in-los-angeles
  ["US-CA/petrolia", "ペトロリア"],
  ["US-CA/pinnacles", "ピナクルズ"],
  ["VU/isangel", "イサンゲル"], // Vanuatu MIPU: https://mipu.gov.vu/index.php?catid=10&id=28%3Ahanding-over-isangel-loop-road-project&view=article
  ["VU/lakatoro", "ラカトロ"], // JICA: https://www.jica.go.jp/volunteer/outline/publication/pamphlet/crossroad/202602/pdf/crossroads_2026_02.pdf
  ["VU/norsup", "ノルサップ"],
  ["VU/port olry", "ポート・オルリー"], // Vanuatu Tourism Office: https://www.vanuatu.travel/en/about-vanuatu/provinces/sanma/santo/relax-recharge-with-four-fabulous-days-on-santo
  ["VU/sola", "ソラ"] // Vanuatu government: https://duap.gov.vu/index.php/news-2/197-sola-zoning-planning-framework-launched-to-support-sustainable-development
]);

export function normalizeWorldPlaceKey(value) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").replace(/[’‘]/gu, "'")
    .replace(/[-–—]/gu, " ").toLowerCase().trim().replace(/\s+/gu, " ");
}

let countryNames;
function getCountryNameIndex() {
  if (countryNames) return countryNames;
  const names = new Map();
  if (typeof Intl.DisplayNames === "function") {
    const english = new Intl.DisplayNames("en", { type: "region", fallback: "none" });
    const japanese = new Intl.DisplayNames("ja", { type: "region", fallback: "none" });
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    for (const first of letters) {
      for (const second of letters) {
        const code = first + second;
        const name = english.of(code);
        const ja = japanese.of(code);
        // Ignore obsolete region codes that Intl returns as aliases of present-day regions.
        const locale = `und-${code}`;
        if (name && ja && code !== "ZZ" && Intl.getCanonicalLocales(locale)[0] === locale) {
          names.set(normalizeWorldPlaceKey(name), { code, ja });
        }
      }
    }
    for (const [alias, code] of Object.entries(COUNTRY_ALIASES)) {
      const ja = japanese.of(code);
      if (ja) names.set(alias, { code, ja });
    }
  }
  countryNames = names;
  return names;
}

function findJapaneseRegion(key) {
  const name = key.replace(/^the /u, "");
  const direct = REGIONS.get(name);
  if (direct) return direct;
  const section = /^(east central|west central|north(?:ern)?|east(?:ern)?|south(?:ern)?|west(?:ern)?|central) (.+)$/u.exec(name);
  const base = section && REGIONS.get(section[2]);
  return base ? `${base}${REGION_PARTS.get(section[1])}` : null;
}

function formatJapaneseReference(name, gazetteer) {
  const parts = name.split(/\s*,\s*/u);
  const suffix = parts.at(-1);
  const suffixKey = normalizeWorldPlaceKey(suffix);
  const state = parts.length > 1 && Object.hasOwn(US_STATES, suffix) ? US_STATES[suffix] : null;
  const region = state ? { code: "US", subdivision: `US-${suffix}`, ja: state[1] }
    : getCountryNameIndex().get(suffixKey) ?? usStatesByName.get(suffixKey);
  const localNames = region ? parts.slice(0, -1).reverse() : parts;
  const countryPlaces = gazetteer[region?.code] ?? {};
  const scope = region?.subdivision ?? region?.code;
  const translated = localNames.map((part) => {
    const normalized = normalizeWorldPlaceKey(part);
    const area = normalized.endsWith(" region");
    const key = area ? normalized.slice(0, -7) : normalized;
    const localName = findJapaneseRegion(key)
      ?? SUPPLEMENTAL_NAMES.get(`${scope}/${part.toLowerCase().normalize("NFC")}`)
      ?? SUPPLEMENTAL_NAMES.get(`${scope}/${key}`)
      ?? (Object.hasOwn(countryPlaces, key) ? countryPlaces[key] : null);
    return localName ? `${localName}${area ? "周辺" : ""}` : part;
  });
  return region ? [region.ja, ...translated].join("・") : translated.join(", ");
}

export function formatJapaneseWorldEarthquakePlace(place, gazetteer = {}) {
  if (!place) return "";
  const distance = /^(\d+(?:\.\d+)?)\s*km\s+([NSEW]{1,3})\s+of\s+(.+)$/iu.exec(place);
  const bearing = distance && DIRECTIONS.get(distance[2].toLowerCase());
  if (bearing) return `${formatJapaneseReference(distance[3], gazetteer)}の${bearing}${distance[1]}km`;

  const coast = /^(off|near) the (?:(north|east|south|west) )?coast of (.+)$/iu.exec(place);
  if (coast) {
    const offshore = coast[1].toLowerCase() === "off";
    const shore = coast[2] ? `の${DIRECTIONS.get(coast[2].toLowerCase())}岸` : offshore ? "" : "沿岸";
    return `${formatJapaneseReference(coast[3], gazetteer)}${shore}${offshore ? "沖" : "付近"}`;
  }

  const relative = /^(north|east|south|west|northeast|southeast|southwest|northwest) of (.+)$/iu.exec(place);
  if (relative) return `${formatJapaneseReference(relative[2], gazetteer)}の${DIRECTIONS.get(relative[1].toLowerCase())}方`;

  const region = /^(.+) region$/iu.exec(place);
  if (region) return `${formatJapaneseReference(region[1], gazetteer)}周辺`;

  return formatJapaneseReference(place, gazetteer);
}
