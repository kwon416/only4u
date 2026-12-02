// 소개 화면 자리. 샘플과 제작 흐름은 다음 단계에서 구현한다.
// 아직 동작하지 않는 기능은 버튼으로 노출하지 않는다.
export default function Home() {
  return (
    <main style={{ maxWidth: 480, margin: "0 auto", padding: "64px 24px" }}>
      <h1 style={{ fontSize: "2rem", margin: 0 }}>only4u</h1>
      <p style={{ color: "var(--muted)" }}>사진과 편지로 만드는 크리스마스 선물을 준비하고 있어요.</p>
    </main>
  );
}
