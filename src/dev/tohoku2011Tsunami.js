// Warning areas are the 21:35 bulletin. Observations are the later JMA
// technical report values and are not a reconstruction of the 21:35 feed.
const WARNING_SOURCE = "https://ds.data.jma.go.jp/eqev/data/tsunamihyoka/20110311Tohokuchihoutaiheiyouoki/index.html";
const OBSERVATION_SOURCE = "https://www.data.jma.go.jp/eqev/data/2011_03_11_tohoku/tsunami_jp.pdf";

const AREAS = {
  "100":"北海道太平洋沿岸東部", "101":"北海道太平洋沿岸中部", "102":"北海道太平洋沿岸西部",
  "110":"北海道日本海沿岸北部", "111":"北海道日本海沿岸南部", "120":"オホーツク海沿岸",
  "200":"青森県日本海沿岸", "201":"青森県太平洋沿岸", "202":"陸奥湾", "210":"岩手県",
  "220":"宮城県", "230":"秋田県", "240":"山形県", "250":"福島県", "300":"茨城県",
  "310":"千葉県九十九里・外房", "311":"千葉県内房", "312":"東京湾内湾", "320":"伊豆諸島",
  "321":"小笠原諸島", "330":"相模湾・三浦半島", "340":"新潟県上中下越", "341":"佐渡",
  "350":"富山県", "360":"石川県能登", "380":"静岡県", "390":"愛知県外海", "391":"伊勢・三河湾",
  "400":"三重県南部", "510":"大阪府", "521":"兵庫県瀬戸内海沿岸", "522":"淡路島南部",
  "530":"和歌山県", "560":"岡山県", "570":"広島県", "580":"徳島県", "590":"香川県",
  "600":"愛媛県宇和海沿岸", "601":"愛媛県瀬戸内海沿岸", "610":"高知県", "701":"山口県瀬戸内海沿岸",
  "710":"福岡県瀬戸内海沿岸", "712":"有明・八代海", "730":"長崎県西方", "740":"熊本県天草灘沿岸",
  "750":"大分県瀬戸内海沿岸", "751":"大分県豊後水道沿岸", "760":"宮崎県", "770":"鹿児島県東部",
  "771":"種子島・屋久島地方", "772":"奄美諸島・トカラ列島", "773":"鹿児島県西部",
  "800":"沖縄本島地方", "801":"大東島地方", "802":"宮古島・八重山地方"
  ,"711":"福岡県日本海沿岸", "720":"佐賀県北部", "731":"壱岐・対馬"
};

const GROUPS = [
  ["major-warning", "大津波警報", "53", "100 101 102 200 201 210 220 250 300 310 311 320 321 330 380 530 580"],
  ["warning", "津波警報", "51", "111 202 312 390 391 400 522 600 610 712 730 740 750 751 760 770 773 771 772 800 801 802"],
  ["advisory", "津波注意報", "62", "110 230 240 340 341 350 360 510 521 560 570 590 601 701 710 711 720 731"]
];

const OBSERVATIONS = [
  ["25030", "250", "相馬", "", "15:51", "9.3m", "以上"],
  ["30001", "300", "大洗", "15:17", "16:52", "4.0m", ""],
  ["21001", "210", "宮古", "15:01", "15:26", "8.5m", "以上"],
  ["21002", "210", "大船渡", "", "15:18", "8.0m", "以上"],
  ["22002", "220", "石巻市鮎川", "", "15:26", "8.6m", "以上"],
  ["20102", "201", "むつ市関根浜", "15:30", "18:16", "2.79m", ""],
  ["10002", "100", "根室市花咲", "15:43", "15:57", "2.86m", ""],
  ["10100", "101", "浦河", "15:20", "16:42", "2.8m", ""],
  ["10221", "102", "苫小牧東港", "15:34", "16:17", "2.46m", "以上"],
  ["25002", "250", "いわき市小名浜", "15:08", "15:39", "3.33m", ""]
];

export function createTohoku2011TsunamiReport() {
  return {
    id: "historical-tohoku-20110311", eventId: "historical-tohoku-20110311",
    title: "東北地方太平洋沖地震（過去の記録）",
    headline: "警報区域は2011年3月11日21:35時点、観測値は後日刊行された気象庁技術報告による過去の記録です。現在の津波情報ではありません。",
    reportTime: "2011/03/11 21:35", reportTimeRaw: "2011-03-11T12:35:00.000Z",
    targetDateTime: "2011/03/11 21:35", validDateTime: "",
    earthquakes: [{ hypocenterName: "三陸沖", coordinates: [142.86, 38.10333], depth: 24,
      magnitude: "Mw9.0", eventTime: "2011/03/11 14:46" }],
    areas: GROUPS.flatMap(([level, grade, gradeCode, codes]) => codes.split(" ").map(code => ({
      code, name: AREAS[code], level, grade, gradeCode, height: "", heightCondition: "",
      arrivalTime: "", arrivalCondition: "", lastGrade: ""
    }))),
    observations: OBSERVATIONS.map(([stationCode, areaCode, stationName, arrivalTime, maxHeightTime, maxHeight, maxHeightCondition]) => ({
      id: stationCode || stationName, stationCode, areaCode, areaName: AREAS[areaCode], stationName,
      arrivalTime: arrivalTime ? `2011/03/11 ${arrivalTime}` : "", firstWavePolarity: "", firstWaveHeight: "",
      maxHeightTime: maxHeightTime ? `2011/03/11 ${maxHeightTime}` : "", maxHeight, maxHeightCondition,
      reportTime: "", offshore: false
    })),
    offshoreObservations: [], forecastAreas: [], estimatedAreas: [], mapFeatures: [],
    highestLevel: "major-warning", isActive: true, isCancellation: false,
    sourceUrls: [WARNING_SOURCE, OBSERVATION_SOURCE], isTestScenario: true,
    testScenarioKey: "tohoku2011", testScenarioLabel: "東日本大震災（2011年・気象庁資料）"
  };
}
