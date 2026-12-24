// 저장소 루트에서 실행: node scripts/generate-brand-images.mjs
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const root = new URL("../", import.meta.url);
const output = new URL("src/app/", root);
// 색과 봉투 그림은 받는 화면(src/app/tokens.css의 밤 색, src/components/post/Envelope.tsx)과 같다.
const night = "#1d382e";
const nightDeep = "#11271f";
const cream = "#f6e9d1";
const gold = "#d9ba82";

// 작은 크기에서도 알아보도록 우표·소인·안쪽 선을 뺀 봉투와 봉인
const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="${night}"/>
  <rect x="7" y="15" width="50" height="35" rx="2" fill="#e2c694"/>
  <path fill="#f0dbb0" d="M8 50l20-17q4-3 8 0l20 17z"/>
  <path fill="#f6e4bf" stroke="#b08d5a" stroke-width="1.5" stroke-linejoin="round" d="M8 15.5h48L35 34q-3 2.5-6 0z"/>
  <circle cx="32" cy="34" r="10.5" fill="#8f292d"/>
  <path fill="${cream}" d="M32 26.5l4.5 6h-2.3l3.3 4.5h-4.500v3h-2v-3h-4.5l3.3-4.5h-2.300z"/>
</svg>\n`;

// 글자는 글꼴에서 뽑은 윤곽 경로다(로고 Marck Script, 소인 Cormorant Garamond, 둘 다 OFL). SVG <text>나 시스템 폰트를 쓰지 않는다.
const wordmark = "M295 -297Q321 -254 321 -202Q321 -121 265 -58Q209 6 133 6Q75 6 42 -28Q10 -61 10 -120Q10 -215 84 -290Q158 -366 250 -366Q267 -366 274 -365L277 -332Q197 -332 144 -286Q91 -240 91 -168Q91 -125 112 -98Q133 -72 174 -72Q214 -72 238 -108Q262 -144 262 -192Q262 -241 243 -281ZM760 -121 781 -105Q759 -61 720 -31Q682 -1 651 -1Q620 -1 602 -19Q584 -37 584 -64Q584 -91 618 -158Q653 -226 653 -258Q653 -272 642 -284Q630 -295 614 -295Q563 -295 511 -218Q459 -140 395 6L335 -15Q354 -131 390 -242Q425 -352 455 -400L496 -387Q468 -316 425 -142Q563 -378 679 -378Q704 -378 720 -361Q737 -344 737 -321Q737 -298 731 -280Q725 -261 694 -194Q662 -126 662 -109Q662 -92 672 -82Q682 -73 691 -73Q700 -73 706 -76Q712 -79 720 -85Q727 -91 733 -96Q739 -101 748 -110Q756 -118 760 -121ZM961 -96 982 -79Q948 -26 924 -2Q899 21 869 21Q839 21 820 -3Q801 -27 801 -63Q801 -133 893 -364Q985 -596 1082 -772L1126 -748Q1028 -558 949 -370Q870 -183 870 -101Q870 -54 905 -54Q933 -54 961 -96ZM1487 -63 1490 -37Q1486 -34 1397 -1Q1385 65 1366 130Q1348 194 1330 228Q1311 261 1286 294Q1236 360 1151 360Q1109 360 1084 334Q1059 308 1059 263Q1059 90 1349 -15L1403 -205Q1317 -76 1248 -46Q1214 -30 1176 -30Q1139 -30 1116 -54Q1094 -78 1094 -124Q1094 -170 1126 -252Q1157 -335 1196 -391L1245 -370Q1242 -367 1217 -317Q1173 -226 1173 -182Q1173 -138 1190 -123Q1207 -108 1240 -108Q1273 -108 1314 -148Q1356 -187 1443 -304L1479 -283Q1471 -250 1444 -164Q1416 -77 1406 -31ZM1343 15Q1280 44 1232 81Q1142 149 1142 213Q1142 237 1156 252Q1170 267 1191 267Q1291 267 1343 15ZM1676 -40Q1676 -93 1705 -168Q1642 -163 1602 -155Q1563 -147 1560 -147Q1537 -147 1524 -164Q1512 -181 1512 -196Q1512 -210 1513 -214Q1519 -246 1597 -318Q1675 -389 1761 -447Q1847 -505 1874 -505Q1891 -505 1902 -494Q1912 -483 1912 -466Q1912 -448 1893 -418Q1874 -387 1860 -361Q1847 -335 1838 -315Q1820 -274 1809 -244Q1843 -246 1866 -246Q1889 -246 1905 -244Q1892 -179 1888 -176L1780 -174Q1754 -127 1738 -17L1680 -8Q1676 -21 1676 -40ZM1730 -237Q1753 -299 1824 -431Q1764 -400 1684 -330Q1604 -260 1575 -214Q1677 -232 1730 -237ZM2314 -110 2335 -93Q2318 -51 2282 -22Q2245 7 2216 7Q2186 7 2169 -14Q2152 -34 2152 -67Q2152 -100 2163 -152Q2116 -78 2062 -36Q2008 6 1971 6Q1915 6 1915 -74Q1915 -142 1961 -248Q2007 -354 2028 -371L2076 -350Q2035 -284 2014 -220Q1993 -156 1993 -134Q1993 -113 2006 -100Q2020 -87 2038 -87Q2078 -87 2138 -160Q2197 -234 2259 -380L2310 -357Q2308 -349 2264 -241Q2221 -133 2221 -112Q2221 -90 2230 -79Q2240 -68 2250 -68Q2259 -68 2264 -69Q2269 -70 2274 -73Q2279 -76 2282 -78Q2286 -80 2291 -85L2299 -92Q2301 -95 2306 -102Q2312 -108 2314 -110Z";
const postmark = "M37 -23Q98 -76 138 -114Q179 -153 202 -181Q226 -209 236 -232Q246 -256 246 -279Q246 -317 226 -344Q205 -371 168 -371Q128 -371 103 -336Q78 -302 58 -241Q57 -239 51 -240Q45 -241 46 -244L88 -408Q89 -411 95 -410Q101 -408 99 -406Q95 -388 100 -383Q106 -378 113 -378Q129 -378 154 -388Q180 -399 220 -399Q274 -399 304 -372Q335 -345 335 -303Q335 -270 317 -240Q299 -211 270 -184Q241 -156 206 -130Q172 -103 136 -76Q133 -73 135 -71Q137 -69 141 -69Q199 -69 240 -70Q281 -72 306 -77Q332 -82 346 -94Q360 -105 365 -124Q366 -128 372 -127Q377 -126 377 -124L358 -11Q358 -7 356 -4Q353 0 349 0Q279 0 198 0Q117 0 43 0Q39 0 36 -10Q33 -19 37 -23ZM434 -8Q430 -8 426 -12Q423 -16 427 -20L731 -396Q733 -399 740 -398Q746 -397 746 -392V141Q746 152 738 155L672 188Q663 193 663 182V-291L726 -338L485 -48Q482 -44 484 -42Q486 -41 490 -41Q546 -41 589 -42Q632 -42 669 -42Q706 -43 742 -44Q779 -46 820 -47Q823 -47 824 -36Q824 -24 822 -12Q821 -1 818 -1Q780 -3 740 -4Q701 -6 656 -6Q612 -7 558 -8Q503 -8 434 -8ZM1497 0Q1494 0 1494 -6Q1494 -12 1497 -12Q1522 -12 1532 -20Q1543 -28 1527 -51L1213 -535Q1185 -578 1160 -596Q1135 -613 1105 -613Q1102 -613 1102 -619Q1102 -625 1105 -625Q1124 -625 1146 -624Q1168 -622 1187 -622Q1229 -622 1265 -624Q1301 -625 1328 -625Q1330 -625 1330 -619Q1330 -613 1328 -613Q1303 -613 1292 -606Q1281 -598 1297 -573L1616 -83Q1641 -45 1668 -28Q1694 -12 1731 -12Q1734 -12 1734 -6Q1734 0 1731 0Q1710 0 1684 -1Q1658 -2 1629 -2Q1587 -2 1556 -1Q1524 0 1497 0ZM1099 0Q1096 0 1096 -6Q1096 -12 1099 -12Q1130 -12 1171 -40Q1212 -68 1257 -131L1390 -311L1406 -298L1285 -127Q1247 -73 1252 -42Q1257 -12 1306 -12Q1308 -12 1308 -6Q1308 0 1306 0Q1277 0 1252 -1Q1227 -2 1185 -2Q1158 -2 1141 -1Q1124 0 1099 0ZM1424 -313 1408 -326 1527 -495Q1566 -551 1562 -582Q1557 -613 1508 -613Q1506 -613 1506 -619Q1506 -625 1508 -625Q1536 -625 1562 -624Q1587 -622 1629 -622Q1657 -622 1674 -624Q1691 -625 1715 -625Q1718 -625 1718 -619Q1718 -613 1715 -613Q1684 -613 1642 -584Q1601 -554 1554 -490ZM1956 -81Q1956 -52 1962 -37Q1967 -22 1983 -17Q1999 -12 2032 -12Q2035 -12 2035 -6Q2035 0 2032 0Q2007 0 1976 -1Q1945 -2 1907 -2Q1872 -2 1840 -1Q1808 0 1783 0Q1780 0 1780 -6Q1780 -12 1783 -12Q1815 -12 1832 -17Q1849 -22 1854 -37Q1860 -52 1860 -81V-544Q1860 -573 1854 -588Q1849 -602 1832 -608Q1815 -613 1783 -613Q1780 -613 1780 -619Q1780 -625 1783 -625Q1808 -625 1840 -624Q1872 -622 1907 -622Q1945 -622 1976 -624Q2008 -625 2032 -625Q2035 -625 2035 -619Q2035 -613 2032 -613Q2000 -613 1984 -607Q1967 -601 1962 -586Q1956 -571 1956 -542ZM2295 -81Q2295 -52 2300 -37Q2306 -22 2322 -17Q2338 -12 2371 -12Q2374 -12 2374 -6Q2374 0 2371 0Q2346 0 2315 -1Q2284 -2 2246 -2Q2211 -2 2179 -1Q2147 0 2122 0Q2119 0 2119 -6Q2119 -12 2122 -12Q2154 -12 2171 -17Q2188 -22 2194 -37Q2199 -52 2199 -81V-544Q2199 -573 2194 -588Q2188 -602 2171 -608Q2154 -613 2122 -613Q2119 -613 2119 -619Q2119 -625 2122 -625Q2147 -625 2179 -624Q2211 -622 2246 -622Q2284 -622 2316 -624Q2347 -625 2371 -625Q2374 -625 2374 -619Q2374 -613 2371 -613Q2339 -613 2322 -607Q2306 -601 2300 -586Q2295 -571 2295 -542Z";

const waxOutline = "M26 3C30.667 1 35 1.667 39 5C43 8.333 46.667 11 50 13C54 15.667 55.333 19.667 54 25C56.667 29.667 56 34.667 52 40C49.333 44.667 45.333 47.333 40 48C35.333 52.667 29.667 54 23 52C17.667 53.333 13 51.667 9 47C3.667 44.333 1.667 40.333 3 35C-.333 29.667 0 24.667 4 20C5.333 14.667 8.667 11 14 9C16.667 6.333 20.667 4.333 26 3Z";
const stamp = await sharp(await readFile(new URL("public/post/stamp.webp", root))).resize(180, 216, { fit: "cover" }).png().toBuffer();
const envelope = `
  <rect x=".5" y=".5" width="317" height="185" rx="3" fill="url(#paper)" stroke="#b69261" stroke-opacity=".7"/>
  <path d="M1 184V2L159 115L317 2V184H1Z" fill="#e2c694" stroke="#c5a474"/>
  <path d="M1 185L139 91C152.333 81 165.667 81 179 91L317 185H1Z" fill="#ebd3a2" stroke="#c8aa79"/>
  <path d="M9 179L141 98C153 88.667 165 88.667 177 98L309 179" fill="none" stroke-width="1.3" stroke="#f6e2bb"/>
  <path d="M1 1H317L174 98C164 106 154 106 144 98L1 1Z" fill="#ead1a1" stroke="#b89766"/>
  <path d="M8 4L147 93C155 99.667 163 99.667 171 93L310 4" fill="none" stroke-width="1.1" stroke="#f8e6bd"/>
  <g transform="rotate(5 272.7 48.2)">
    <rect x="246.2" y="17.2" width="53" height="62" fill="#f8ebcd" stroke="#af9266" stroke-opacity=".6" stroke-dasharray="3 2"/>
    <image href="data:image/png;base64,${stamp.toString("base64")}" x="250.2" y="21.2" width="45" height="54"/>
  </g>
  <g transform="translate(160 25)" fill="none" stroke="#953c36" stroke-width="1.15" opacity=".63">
    <circle cx="27" cy="27" r="23"/><circle cx="27" cy="27" r="20" stroke-dasharray="2 1.5"/>
    <path d="M54 17C63 11 69 23 78 17C87 11 93 23 101 17M54 23C63 17 69 29 78 23C87 17 93 29 101 23M54 29C63 23 69 35 78 29C87 23 93 35 101 29M54 35C63 29 69 41 78 35C87 29 93 41 101 35"/>
  </g>
  <path transform="translate(172.95 54.54) scale(0.0117)" fill="#963f37" opacity=".77" d="${postmark}"/>
  <g transform="translate(130 73)">
    <path transform="translate(0 3)" fill="#352115" opacity=".3" d="${waxOutline}"/>
    <path fill="#822323" stroke="#5e191a" stroke-width="1.4" d="${waxOutline}"/>
    <circle cx="29" cy="27" r="19" fill="#973832" stroke="#bd6353" stroke-width="1.2"/>
    <circle cx="29" cy="27" r="16.5" fill="none" stroke="#5c211e"/>
    <path d="M29 33V39M29 14L24 21H27L21 27H25L19 33H39L33 27H37L31 21H34L29 14Z" fill="none" stroke="#e8a18b" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;

const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night}"/><stop offset="1" stop-color="${nightDeep}"/></linearGradient>
    <linearGradient id="paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eed8a7"/><stop offset="1" stop-color="#d5b987"/></linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#night)"/>
  <rect x="26.5" y="26.5" width="1147" height="577" fill="none" stroke="${gold}" stroke-opacity=".4"/>
  <rect x="352" y="84" width="496" height="292" rx="6" fill="#07130e" opacity=".35"/>
  <g transform="translate(352 74) scale(1.560)">${envelope}</g>
  <path transform="translate(444.63 512.30) scale(0.1325)" fill="${cream}" d="${wordmark}"/>
  <g fill="none" stroke="${gold}" stroke-opacity=".45"><path d="M150 485.5h210M840 485.5h210"/></g>
  <g fill="${gold}"><path d="M255 470l4 11.5 11.5 4-11.5 4-4 11.5-4-11.5-11.5-4 11.5-4z"/><path d="M945 470l4 11.5 11.5 4-11.5 4-4 11.5-4-11.5-11.5-4 11.5-4z"/></g>
</svg>`;

const iconSource = Buffer.from(iconSvg);
function rasterIcon(size) {
  return sharp(iconSource).resize(size, size).removeAlpha();
}

// ICO는 16px·32px의 32비트 DIB와 불투명 AND 마스크를 한 컨테이너에 담는다.
async function makeIco(sizes) {
  const frames = await Promise.all(sizes.map(async (size) => {
    const rgb = await rasterIcon(size).raw().toBuffer();
    const pixelBytes = size * size * 4;
    const maskStride = Math.ceil(size / 32) * 4;
    const dib = Buffer.alloc(40 + pixelBytes + maskStride * size);
    dib.writeUInt32LE(40, 0);
    dib.writeInt32LE(size, 4);
    dib.writeInt32LE(size * 2, 8); // XOR 픽셀과 AND 마스크의 높이를 합한다.
    dib.writeUInt16LE(1, 12);
    dib.writeUInt16LE(32, 14);
    dib.writeUInt32LE(pixelBytes, 20);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const from = ((size - 1 - y) * size + x) * 3;
        const to = 40 + (y * size + x) * 4;
        dib[to] = rgb[from + 2];
        dib[to + 1] = rgb[from + 1];
        dib[to + 2] = rgb[from];
        dib[to + 3] = 255;
      }
    }
    return dib;
  }));

  const directory = Buffer.alloc(6 + 16 * sizes.length);
  directory.writeUInt16LE(1, 2); // ICO 형식
  directory.writeUInt16LE(sizes.length, 4);
  let offset = directory.length;
  for (const [index, size] of sizes.entries()) {
    const entry = 6 + index * 16;
    directory[entry] = size;
    directory[entry + 1] = size;
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(frames[index].length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += frames[index].length;
  }
  return Buffer.concat([directory, ...frames]);
}

const [og, apple, favicon] = await Promise.all([
  sharp(Buffer.from(ogSvg)).removeAlpha().png({ compressionLevel: 9 }).toBuffer(),
  rasterIcon(180).png({ compressionLevel: 9 }).toBuffer(),
  makeIco([16, 32]),
]);

if (og.length > 300_000) throw new Error("공통 미리보기 이미지가 300KB를 넘어요.");

await Promise.all([
  writeFile(new URL("opengraph-image.png", output), og),
  writeFile(new URL("icon.svg", output), iconSvg),
  writeFile(new URL("apple-icon.png", output), apple),
  writeFile(new URL("favicon.ico", output), favicon),
]);
