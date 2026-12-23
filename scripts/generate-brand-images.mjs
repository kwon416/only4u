// 저장소 루트에서 실행: node scripts/generate-brand-images.mjs
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const output = new URL("../src/app/", import.meta.url);
const pine = "#174b3b";
const night = "#103a30";
const cream = "#fff5db";
const berry = "#a13a47";
const gold = "#eabf73";

// 64px 좌표계에 그린 봉투와 카드. 세 아이콘과 미리보기에서 같은 원본을 쓴다.
const card = `
  <path fill="${gold}" d="M18 11a2 2 0 0 1 2-2h24a2 2 0 0 1 2 2v36H18z"/>
  <path fill="${berry}" d="M32 29c-9-5.5-9-12-4.5-12 2.3 0 3.800 1.4 4.5 3 .7-1.600 2.200-3 4.5-3 4.5 0 4.5 6.5-4.5 12z"/>
  <path fill="${cream}" d="M10 27l22 15 22-15v25a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z"/>
  <path fill="none" stroke="${pine}" stroke-width="2" stroke-linecap="round" d="M13 52l12-11m26 11L39 41"/>
`;

const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="${pine}"/>${card}
</svg>\n`;

// only4u의 여섯 글자를 직접 그린 경로. SVG <text>나 시스템 폰트를 쓰지 않는다.
const wordmark = `
  <path d="M58 69c0 17-10 27-25 27S8 86 8 69s10-27 25-27 25 10 25 27Z"/>
  <path d="M86 96V43m0 13c7-10 14-14 24-14 13 0 20 8 20 23v31"/>
  <path d="M162 17v79"/>
  <path d="m191 43 23 50m24-50-28 63c-5 12-11 17-23 17"/>
  <path d="m305 19-42 52h58m-15-52v77"/>
  <path d="M347 43v31c0 15 7 22 20 22 10 0 18-5 24-15m0-38v53"/>
`;

const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${night}"/>
  <rect x="34" y="34" width="1132" height="562" rx="16" fill="none" stroke="${gold}" stroke-opacity=".55" stroke-width="2"/>
  <path fill="none" stroke="#37705d" stroke-width="2" d="M35 131h190m750 0h190M35 499h190m750 0h190"/>
  <g fill="${gold}">
    <path d="M192 178l6 17 17 6-17 6-6 17-6-17-17-6 17-6zM1008 406l6 17 17 6-17 6-6 17-6-17-17-6 17-6z"/>
    <circle cx="260" cy="157" r="4"/><circle cx="930" cy="462" r="4"/>
  </g>
  <g fill="${cream}" opacity=".8">
    <circle cx="1015" cy="165" r="5"/><circle cx="954" cy="196" r="3"/><circle cx="179" cy="456" r="5"/>
    <circle cx="246" cy="428" r="3"/><circle cx="1062" cy="348" r="3"/><circle cx="133" cy="286" r="3"/>
  </g>
  <circle cx="600" cy="210" r="96" fill="${pine}" stroke="${gold}" stroke-width="2"/>
  <g transform="translate(530 133) scale(2.1875)">${card}</g>
  <g transform="translate(275 322) scale(1.625)" fill="none" stroke="${cream}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">${wordmark}</g>
  <path d="M478 551h205" stroke="${berry}" stroke-width="4" stroke-linecap="round"/>
  <path d="M704 551h18" stroke="${gold}" stroke-width="4" stroke-linecap="round"/>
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
