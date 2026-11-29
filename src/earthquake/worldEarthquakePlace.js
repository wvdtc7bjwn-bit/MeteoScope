const DIRECTIONS = new Map(Object.entries({
  n: "北", nne: "北北東", ne: "北東", ene: "東北東", e: "東", ese: "東南東", se: "南東", sse: "南南東",
  s: "南", ssw: "南南西", sw: "南西", wsw: "西南西", w: "西", wnw: "西北西", nw: "北西", nnw: "北北西",
  north: "北", east: "東", south: "南", west: "西", northeast: "北東", southeast: "南東", southwest: "南西", northwest: "北西"
}));

const COUNTRY_ALIASES = {
  turkey: "TR", "timor leste": "TL", "east timor": "TL", "russian federation": "RU", "viet nam": "VN",
  "republic of korea": "KR", "kyrgyz republic": "KG", "czech republic": "CZ", "the philippines": "PH",
  "u.s. virgin islands": "VI", "united states virgin islands": "VI", "federated states of micronesia": "FM"
};

// USGS uses USPS state abbreviations as trailing qualifiers, such as ", CA".
// https://pe.usps.com/text/pub28/28apb.htm
const US_STATE_NAMES = new Map(Object.entries({
  AK: "アラスカ州", AL: "アラバマ州", AR: "アーカンソー州", AZ: "アリゾナ州", CA: "カリフォルニア州",
  CO: "コロラド州", CT: "コネチカット州", DC: "コロンビア特別区", DE: "デラウェア州", FL: "フロリダ州",
  GA: "ジョージア州", HI: "ハワイ州", IA: "アイオワ州", ID: "アイダホ州", IL: "イリノイ州",
  IN: "インディアナ州", KS: "カンザス州", KY: "ケンタッキー州", LA: "ルイジアナ州", MA: "マサチューセッツ州",
  MD: "メリーランド州", ME: "メイン州", MI: "ミシガン州", MN: "ミネソタ州", MO: "ミズーリ州",
  MS: "ミシシッピ州", MT: "モンタナ州", NC: "ノースカロライナ州", ND: "ノースダコタ州", NE: "ネブラスカ州",
  NH: "ニューハンプシャー州", NJ: "ニュージャージー州", NM: "ニューメキシコ州", NV: "ネバダ州", NY: "ニューヨーク州",
  OH: "オハイオ州", OK: "オクラホマ州", OR: "オレゴン州", PA: "ペンシルベニア州", RI: "ロードアイランド州",
  SC: "サウスカロライナ州", SD: "サウスダコタ州", TN: "テネシー州", TX: "テキサス州", UT: "ユタ州",
  VA: "バージニア州", VT: "バーモント州", WA: "ワシントン州", WI: "ウィスコンシン州", WV: "ウェストバージニア州",
  WY: "ワイオミング州"
}));

const REGIONS = new Map(Object.entries({
  "balleny islands": "バレニー諸島",
  "bonin islands": "小笠原諸島",
  "fiji islands": "フィジー諸島",
  "izu islands": "伊豆諸島",
  "kermadec islands": "ケルマデック諸島",
  "macquarie island": "マッコーリー島",
  "mariana islands": "マリアナ諸島",
  "mauritius reunion": "モーリシャス・レユニオン",
  "mid atlantic ridge": "大西洋中央海嶺",
  "northern mid atlantic ridge": "大西洋中央海嶺北部",
  "revilla gigedo islands": "レビジャヒヘド諸島",
  "revillagigedo islands": "レビジャヒヘド諸島",
  "ryukyu islands": "琉球諸島",
  "south sandwich islands": "サウスサンドウィッチ諸島",
  "southeast indian ridge": "南東インド洋海嶺",
  "southwest indian ridge": "南西インド洋海嶺",
  "southern mid atlantic ridge": "大西洋中央海嶺南部"
}));

// USGS reference places missing from Natural Earth, scoped by country or subdivision.
const SUPPLEMENTAL_NAMES = new Map([
  ["CL/aisen", "アイセン"], // IDE-JETRO: https://www.ide.go.jp/library/Japanese/Publish/Reports/InterimReport/2012/pdf/C08_ch5.pdf
  ["GU/merizo village", "メリッソ"], // Guam Visitors Bureau: https://www.visitguam.jp/weekly/post/merizopier/
  ["GU/piti village", "ピティ"], // Guam Visitors Bureau: https://www.visitguam.jp/chamorro-culture/villages/piti/
  ["ID/bitung", "ビトゥン"], // JICA: https://openjicareport.jica.go.jp/pdf/12380846.pdf
  ["ID/kepulauan babar", "ババル諸島"], // WWF Indonesia: https://www.wwf.id/en/blog/babar-islands-maluku-officially-managed-conservation-area
  ["ID/taliwang", "タリワン"], // TUFS: https://www.aa.tufs.ac.jp/~asako/Sumbawa/01Introduction.pdf
  ["ID/tobelo", "トベロ"], // MOFA: https://www.mofa.go.jp/mofaj/gaiko/oda/shimin/oda_ngo/shien/05_saigai/pdfs/05_saigai_03.pdf
  ["IN/mangan", "マンガン"], // District of Mangan: https://mangan.nic.in/mangan-sub-division/
  ["IR/kuh sefid", "クーフ・セフィード"],
  ["MX/puerto madero", "プエルトマデーロ"], // City of Yokohama: https://www.city.yokohama.lg.jp/city-info/yokohamashi/yokohamako/kkihon/tokei/link.files/PortCodeBookAll2025-04.pdf
  ["NZ/hicks bay", "ヒックスベイ"], // National Library of New Zealand: https://natlib.govt.nz/records/22602004
  ["PA/la tronosa", "ラ・トロノサ"], // Panama MIDA: https://mida.gob.pa/2026/10/19/mida-en-los-santos-fortalece-su-labor-solidaria-en-apoyo-a-las-familias-damnificadas/
  ["PE/carhuamayo", "カルワマヨ"], // Municipality of Carhuamayo: https://www.gob.pe/institucion/municarhuamayo/normas-legales/6676131
  ["PE/san juan", "サン・フアン"], // Municipality of Marcona: https://www.gob.pe/74417-turismo-en-marcona
  ["PG/finschhafen", "フィンシュハーフェン"], // JICA: https://openjicareport.jica.go.jp/pdf/11684826_02.pdf
  ["PG/kokopo", "ココポ"], // JICA: https://www.jica.go.jp/information/press/2026/20260917_11.html
  ["PH/cabatuan", "カバトゥアン"], // Iloilo Province: https://iloilo.gov.ph/index.php/en/node/152
  ["PH/sarangani", "サランガニ"], // Davao Occidental Province: https://davaooccidental.gov.ph/municipalities-sarangani/
  ["PW/tobi village", "トビ村"], // Palau MHRCTD: https://ministryofhrctd.pw/wp-content/uploads/2023/09/Cultural-Site-Stamp-Description.pdf
  ["RU/severo kuril'sk", "セベロクリリスク"], // JMA: https://www.data.jma.go.jp/asahikawa/shosai/jisin/kaisetsu_file/150917kaisetsu1.pdf
  ["RU/tyrma", "ティルマ"], // TUAT: https://tuat.repo.nii.ac.jp/record/1953/files/202103TashiroYuto_F.pdf
  ["RU/vilyuchinsk", "ヴィリュチンスク"], // RECNA: https://www.recna.nagasaki-u.ac.jp/recna/nuclear1/nuclear_list_bn/nuclear_list_201408/russia201408
  ["RU/yelizovo", "エリゾボ"], // JETRO: https://www.jetro.go.jp/biznews/2018/08/71530dffc03d3923.html
  ["SB/auki", "アウキ"], // JICA: https://www.jica.go.jp/oda/project/0961790/
  ["TL/lospalos", "ロスパロス"], // Government of Timor-Leste: https://timor-leste.gov.tl/?lang=en&p=46472
  ["TO/houma", "ホウマ"], // JICA: https://www.jica.go.jp/Resource/hiroba/news/notice/2019/jhqv8b00000654yb-att/jhqv8b000006550x.pdf
  ["TR/guvercinlik", "ギュヴェルジンリク"], // Turkish Ministry of Agriculture and Forestry: https://ekotaban.tarimorman.gov.tr/alan/281
  ["TW/hengchun", "恒春"], // Taiwan Tourism Administration: https://jp.taiwan.net.tw/m1.aspx?sNo=0024086
  ["US-CA/manhattan beach", "マンハッタンビーチ"], // Discover Los Angeles: https://www.discoverlosangeles.com/jp/the-best-beaches-in-los-angeles
  ["VU/isangel", "イサンゲル"], // Vanuatu MIPU: https://mipu.gov.vu/index.php?catid=10&id=28%3Ahanding-over-isangel-loop-road-project&view=article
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

function formatJapaneseReference(name, gazetteer) {
  const parts = name.split(/\s*,\s*/u);
  const suffix = parts.at(-1);
  const stateName = parts.length > 1 ? US_STATE_NAMES.get(suffix) : null;
  const region = stateName ? { code: "US", subdivision: `US-${suffix}`, ja: stateName }
    : getCountryNameIndex().get(normalizeWorldPlaceKey(suffix));
  const localNames = region ? parts.slice(0, -1) : parts;
  const countryPlaces = gazetteer[region?.code] ?? {};
  const translated = localNames.map((part) => {
    const key = normalizeWorldPlaceKey(part);
    return REGIONS.get(key.replace(/^the /u, ""))
      ?? SUPPLEMENTAL_NAMES.get(`${region?.subdivision ?? region?.code}/${key}`)
      ?? (Object.hasOwn(countryPlaces, key) ? countryPlaces[key] : null)
      ?? part;
  });
  return region ? [region.ja, ...translated].join("・") : translated.join(", ");
}

export function formatJapaneseWorldEarthquakePlace(place, gazetteer = {}) {
  if (!place) return "";
  const distance = /^(\d+(?:\.\d+)?)\s*km\s+([NSEW]{1,3})\s+of\s+(.+)$/iu.exec(place);
  const bearing = distance && DIRECTIONS.get(distance[2].toLowerCase());
  if (bearing) return `${formatJapaneseReference(distance[3], gazetteer)}の${bearing}${distance[1]}km`;

  const coast = /^(off|near) the coast of (.+)$/iu.exec(place);
  if (coast) return `${formatJapaneseReference(coast[2], gazetteer)}${coast[1].toLowerCase() === "off" ? "沖" : "沿岸付近"}`;

  const relative = /^(north|east|south|west|northeast|southeast|southwest|northwest) of (.+)$/iu.exec(place);
  if (relative) return `${formatJapaneseReference(relative[2], gazetteer)}の${DIRECTIONS.get(relative[1].toLowerCase())}方`;

  const region = /^(.+) region$/iu.exec(place);
  if (region) return `${formatJapaneseReference(region[1], gazetteer)}周辺`;

  return formatJapaneseReference(place, gazetteer);
}
