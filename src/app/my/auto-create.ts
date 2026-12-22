// /my 진입 처리. 선물을 만들지는 않는다(GET 화면을 그리는 도중 생성 금지).
// 소개 화면에서 바로 만들기는 서버 액션 openFromIntro가 한다(src/app/actions/create-gift.ts).
// 예전 주소(/my?new=1)로 들어오면 new를 주소에서 지우고 목록을 보여 준다.
export function myPageEntry(input: { newParam: string | string[] | undefined }): "strip-param" | "list" {
  return input.newParam !== undefined ? "strip-param" : "list";
}
