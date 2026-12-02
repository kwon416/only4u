# AGENTS.md

이 저장소에서 작업하는 모든 에이전트(Codex 등)를 위한 안내.

1. 제품 범위·개인정보·완료 기준은 [CLAUDE.md](CLAUDE.md)를 따른다. 이 파일보다 CLAUDE.md가 우선한다.
2. 작업 분담과 각 작업의 지시서는 [docs/dev-plan.md](docs/dev-plan.md)에 있다. 맡은 작업의 파일 범위 밖을 수정하지 않는다.
3. 계약 파일(`src/components/gift-renderer/types.ts`, `src/lib/media/types.ts`)은 수정하지 않는다.
4. 브라우저 코드에서 데이터베이스나 Storage에 직접 접근하지 않는다. `SUPABASE_SECRET_KEY`를 클라이언트 코드에서 참조하지 않는다.
5. `.env.local`의 값을 출력·커밋·로그에 남기지 않는다.
6. 검증 명령: `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run test:db`(Docker 필요), `npm run build`.
