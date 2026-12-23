import { healthResponse } from "@/lib/health/response";
import { createAdminClient } from "@/lib/supabase/admin";
import { PHOTO_BUCKET } from "@/lib/upload/paths";

export const dynamic = "force-dynamic";

// 서비스가 지금 동작하는지: 외부 감시가 5분마다 부른다. 503이면 받는 화면·작성 화면이 열리지 않을 수 있다.
export async function GET() {
  return healthResponse("health", [
    { name: "database", run: async () => !(await createAdminClient().rpc("photo_storage_usage")).error },
    { name: "storage", run: async () => !(await createAdminClient().storage.from(PHOTO_BUCKET).list("", { limit: 1 })).error },
  ]);
}
