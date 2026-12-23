/** 이름 뒤 주격 조사(이/가). 한글이 아닌 글자·이모지로 끝나면 읽는 법을 알 수 없어 '님이'를 붙인다. */
export function subjectParticle(name: string): string {
  const last = name.trim().at(-1);
  if (!last || last < "가" || last > "힣") return "님이";
  return (last.charCodeAt(0) - 0xac00) % 28 === 0 ? "가" : "이";
}
