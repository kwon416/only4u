"use client";

import { useEffect } from "react";

// Supabase 브라우저 라이브러리(약 70KB, gzip)는 첫 화면에 필요 없다.
// 화면이 뜬 뒤 한가할 때 미리 받아 두고(useWarmSupabase), 버튼을 누르면 그것을 쓴다(loadSupabase).
let supabaseModule: Promise<typeof import("./client")> | null = null;

function load() {
  supabaseModule ??= import("./client");
  supabaseModule.catch(() => {
    // 받기에 실패했으면 다음 요청에서 다시 받는다.
    supabaseModule = null;
  });
  return supabaseModule;
}

export async function loadSupabase() {
  return (await load()).createClient();
}

export function useWarmSupabase() {
  useEffect(() => {
    // 일부 iOS Safari에는 requestIdleCallback이 없다.
    if (typeof window.requestIdleCallback !== "function") {
      const timer = window.setTimeout(load, 300);
      return () => window.clearTimeout(timer);
    }
    const idle = window.requestIdleCallback(load, { timeout: 2000 });
    return () => window.cancelIdleCallback(idle);
  }, []);
}
