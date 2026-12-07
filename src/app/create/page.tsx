import { redirect } from "next/navigation";

// 선물 목록·새로 만들기는 내 선물(/my)로 옮겼다. 예전 주소로 들어와도 같은 화면으로 보낸다.
export default function CreatePage() {
  redirect("/my");
}
