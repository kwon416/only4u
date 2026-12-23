import { hasStorageRoom, isUpkeepClean } from "@/lib/health/checks";
import { healthResponse } from "@/lib/health/response";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseUsageBytes, storageLimitBytes } from "../../../../../scripts/ops/storage-limit.mjs";

export const dynamic = "force-dynamic";

// 곧 손봐야 할 일이 있는지: 저장 공간·정리 작업. 서비스는 동작 중이어도 503일 수 있다.
// /api/health와 나눈 이유: 며칠 이어질 수 있는 이 상태가 실제 장애 알림을 가리지 않게 한다.
export async function GET() {
  return healthResponse("health_upkeep", [
    {
      name: "storage_space",
      run: async () => {
        const { data, error } = await createAdminClient().rpc("photo_storage_usage");
        const used = error ? null : parseUsageBytes(data);
        return used !== null && hasStorageRoom(Number(used), storageLimitBytes(process.env.PHOTO_STORAGE_LIMIT_BYTES));
      },
    },
    {
      name: "cleanup",
      run: async () => {
        const { data, error } = await createAdminClient().rpc("upkeep_status");
        return !error && isUpkeepClean(data);
      },
    },
  ]);
}
