// 초안 자동 저장 상태 기계. React와 분리해 단위 테스트한다.
//
// 규칙
// - 입력이 바뀌면 delayMs 뒤 저장한다. 저장은 한 번에 하나만 보내고, 그 사이 바뀐 내용은 끝난 뒤 이어서 보낸다.
// - "저장됨"은 마지막으로 바뀐 내용까지 서버가 받아들였을 때만 표시한다.
// - 실패하면 자동으로 반복하지 않는다. 다음 입력, retry(), 온라인 복귀 때 다시 보낸다.
// - 충돌(409)이면 자동 저장을 멈춘다. 서버 버전을 불러오면(reset) 다시 시작한다.

export type SaveFailureKind = "conflict" | "network" | "server" | "invalid" | "gone";

export type SaveResult<Extra = unknown> =
  | { ok: true; revision: number; extra?: Extra }
  | { ok: false; kind: SaveFailureKind; message: string };

export type AutosaveStatus = "saved" | "pending" | "saving" | "error" | "conflict" | "gone";

export type AutosaveState<Extra = unknown> = {
  status: AutosaveStatus;
  revision: number;
  /** error·gone일 때 사용자에게 보여 줄 안내 */
  message: string | null;
  /** 마지막 성공 응답의 추가 정보(만료일 등) */
  extra: Extra | null;
};

type Options<Doc, Extra> = {
  revision: number;
  /** 처음 불러온 초안의 추가 정보(만료일 등) */
  extra?: Extra | null;
  delayMs: number;
  send: (doc: Doc, revision: number) => Promise<SaveResult<Extra>>;
  onState: (state: AutosaveState<Extra>) => void;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
};

export class AutosaveController<Doc, Extra = unknown> {
  private state: AutosaveState<Extra>;
  private latest: Doc | null = null;
  private dirty = false;
  private inFlight: Promise<void> | null = null;
  private timer: unknown = null;
  private disposed = false;
  private readonly opts: Required<Omit<Options<Doc, Extra>, "extra">>;

  constructor(options: Options<Doc, Extra>) {
    this.opts = {
      setTimer: (fn, ms) => setTimeout(fn, ms),
      clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
      ...options,
    };
    this.state = { status: "saved", revision: options.revision, message: null, extra: options.extra ?? null };
  }

  getState(): AutosaveState<Extra> {
    return this.state;
  }

  /** 아직 서버에 반영되지 않은 변경이 있는지 */
  hasUnsavedChanges(): boolean {
    return this.dirty || this.inFlight !== null;
  }

  update(doc: Doc): void {
    this.latest = doc;
    this.dirty = true;
    if (this.state.status === "conflict" || this.state.status === "gone") return;
    this.set({ status: this.inFlight ? "saving" : "pending", message: null });
    // 화면에서 빠져 있는 동안에는 기록만 하고, resume()이 저장을 예약한다.
    if (!this.disposed) this.schedule(this.opts.delayMs);
  }

  /** 실패 후 다시 시도(버튼·온라인 복귀) */
  retry(): void {
    if (this.state.status !== "error" || !this.dirty) return;
    this.set({ status: "pending", message: null });
    this.schedule(0);
  }

  /** 대기 중인 저장을 바로 보내고 끝날 때까지 기다린다. 모두 저장되면 true */
  async flush(): Promise<boolean> {
    this.cancelTimer();
    if (this.inFlight) await this.inFlight;
    if (this.dirty && (this.state.status === "pending" || this.state.status === "saving" || this.state.status === "error")) {
      await this.run();
    }
    if (this.inFlight) await this.inFlight;
    return !this.dirty && this.state.status === "saved";
  }

  /** 서버 버전을 불러온 뒤 그 revision부터 다시 시작한다. */
  reset(revision: number): void {
    this.cancelTimer();
    this.dirty = false;
    this.latest = null;
    this.state = { status: "saved", revision, message: null, extra: this.state.extra };
    this.opts.onState(this.state);
  }

  /** 화면에서 빠질 때. 대기 중인 저장 타이머를 멈춘다. */
  dispose(): void {
    this.disposed = true;
    this.cancelTimer();
  }

  /**
   * 화면에 다시 붙을 때(React 개발 모드는 마운트→해제→마운트를 한 번 더 한다).
   * 멈춘 동안 들어온 변경이 있으면 다시 저장을 예약한다.
   */
  resume(): void {
    if (!this.disposed) return;
    this.disposed = false;
    this.opts.onState(this.state);
    if (this.dirty && (this.state.status === "pending" || this.state.status === "saving")) this.schedule(this.opts.delayMs);
  }

  private set(patch: Partial<AutosaveState<Extra>>) {
    this.state = { ...this.state, ...patch };
    if (!this.disposed) this.opts.onState(this.state);
  }

  private cancelTimer() {
    if (this.timer !== null) {
      this.opts.clearTimer(this.timer);
      this.timer = null;
    }
  }

  private schedule(ms: number) {
    this.cancelTimer();
    this.timer = this.opts.setTimer(() => {
      this.timer = null;
      void this.run();
    }, ms);
  }

  private run(): Promise<void> {
    if (this.inFlight || !this.dirty || this.latest === null) return this.inFlight ?? Promise.resolve();
    if (this.state.status === "conflict" || this.state.status === "gone") return Promise.resolve();

    const doc = this.latest;
    this.dirty = false;
    this.set({ status: "saving", message: null });

    const job = (async () => {
      let result: SaveResult<Extra>;
      try {
        result = await this.opts.send(doc, this.state.revision);
      } catch {
        result = { ok: false, kind: "network", message: "" };
      }
      if (this.disposed) return;

      if (result.ok) {
        this.state = { ...this.state, revision: result.revision, extra: result.extra ?? this.state.extra };
        if (this.dirty) {
          this.set({ status: "pending" });
          this.schedule(this.opts.delayMs);
        } else {
          this.set({ status: "saved", message: null });
        }
        return;
      }

      // 보내지 못한 내용은 아직 저장되지 않은 것으로 남긴다.
      this.dirty = true;
      if (result.kind === "conflict") this.set({ status: "conflict", message: result.message });
      else if (result.kind === "gone") this.set({ status: "gone", message: result.message });
      else this.set({ status: "error", message: result.message });
    })();

    this.inFlight = job.finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }
}
