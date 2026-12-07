// 실제 인물·외부 이미지를 사용하지 않는 개발용 단색 SVG 생성기.
// 저장소 루트에서 실행: node scripts/generate-dev-images.mjs
import { writeFileSync } from "node:fs";

for (const [name, width, height, color] of [
  ["landscape", 1200, 800, "#87a88e"],
  ["portrait", 700, 1100, "#e2bd75"],
  ["square", 900, 900, "#b56970"],
]) {
  writeFileSync(new URL(`../public/dev/${name}.svg`, import.meta.url),
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="${color}"/></svg>\n`);
}
