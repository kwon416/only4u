import type { MetadataRoute } from "next";

// 수신·제작 화면은 색인하지 않는다. 이것만으로 접근 통제가 되지는 않는다.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/g/", "/create", "/my", "/share/", "/auth/", "/api/"] },
  };
}
