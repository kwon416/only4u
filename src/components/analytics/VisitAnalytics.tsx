"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { usePathname } from "next/navigation";
import { isPublicPage, publicPageUrl } from "@/lib/analytics/public-pages";

function beforeSend(event: BeforeSendEvent): BeforeSendEvent | null {
  const url = publicPageUrl(event.url);
  return url === null ? null : { ...event, url };
}

// 공개 화면에서만 방문 통계(Vercel Web Analytics)를 붙인다. 받는 화면으로 바로 들어오면 스크립트를 불러오지 않는다.
// 공개 화면에서 개인 페이지로 넘어가면 이 컴포넌트가 사라져 방문을 더 보내지 않고, beforeSend가 한 번 더 막는다.
export function VisitAnalytics() {
  return isPublicPage(usePathname()) ? <Analytics beforeSend={beforeSend} /> : null;
}
