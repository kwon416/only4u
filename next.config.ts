import type { NextConfig } from "next";

// 모든 화면에 적용하는 기본 보안 헤더.
const baseSecurityHeaders = [
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
  // 마이크·카메라·위치 권한을 쓰지 않는다.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

// 수신 페이지(/g)는 검색에서 제외하고 공용 캐시에 저장하지 않는다.
const recipientHeaders = [
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
  { key: "Cache-Control", value: "private, no-store" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: baseSecurityHeaders },
      { source: "/g", headers: recipientHeaders },
      { source: "/g/:path*", headers: recipientHeaders },
      // API 응답(초안·개인 데이터)은 어디에도 캐시하지 않는다.
      // 제작자 본인 사진(/api/assets/:id/image)만 경로 응답이 정한 private 캐시를 쓴다(설정 헤더가 응답 헤더를 덮어쓰므로 여기서 뺀다).
      { source: "/api/:path((?!assets/[^/]+/image$).*)", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
};

export default nextConfig;
