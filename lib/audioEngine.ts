const WHISPER_PATH = "/audio/whisper.mp3";
const TAP_PATH = "/audio/tap.wav";

const toSeconds = (milliseconds: number) => milliseconds / 1000;

export class AudioEngine {
  private context: AudioContext;
  private loopDurationSeconds: number;
  private whisperBuffer: AudioBuffer | null = null;
  private tapBuffer: AudioBuffer | null = null;
  private active = false;
  private scheduleHandle: number | null = null;

  constructor(loopDurationMs: number) {
    if (typeof window === "undefined") {
      throw new Error("AudioEngine can only be initialised in the browser");
    }

    this.context = new AudioContext();
    this.loopDurationSeconds = toSeconds(loopDurationMs);
  }

  public async prepare() {
    if (this.whisperBuffer && this.tapBuffer) {
      return;
    }

    const [whisper, tap] = await Promise.all([
      this.loadBuffer(WHISPER_PATH),
      this.loadBuffer(TAP_PATH),
    ]);

    this.whisperBuffer = whisper;
    this.tapBuffer = tap;
  }

  public async start() {
    if (!this.whisperBuffer || !this.tapBuffer) {
      throw new Error("Audio buffers are not ready");
    }

    await this.context.resume();
    this.active = true;
    this.scheduleCycle(this.context.currentTime + 0.05);
  }

  public stop() {
    this.active = false;
    if (this.scheduleHandle) {
      window.clearTimeout(this.scheduleHandle);
      this.scheduleHandle = null;
    }
  }

  public dispose() {
    this.stop();
    if (this.context.state !== "closed") {
      this.context.close().catch(() => {
        // Ignore shutdown errors.
      });
    }
  }

  private scheduleCycle(startTime: number) {
    if (!this.whisperBuffer || !this.tapBuffer) {
      return;
    }

    const whisperSource = this.context.createBufferSource();
    whisperSource.buffer = this.whisperBuffer;

    const whisperGain = this.context.createGain();
    whisperGain.gain.setValueAtTime(0.001, startTime);
    whisperGain.gain.linearRampToValueAtTime(0.75, startTime + 0.5);
    whisperGain.gain.linearRampToValueAtTime(0.6, startTime + this.loopDurationSeconds - 0.9);
    whisperGain.gain.linearRampToValueAtTime(0.001, startTime + this.loopDurationSeconds - 0.18);

    const whisperPanner = this.context.createStereoPanner();
    whisperPanner.pan.setValueAtTime(-0.45, startTime);
    whisperPanner.pan.linearRampToValueAtTime(0.32, startTime + 2.1);
    whisperPanner.pan.linearRampToValueAtTime(0.18, startTime + this.loopDurationSeconds - 0.3);

    const whisperFilter = this.context.createBiquadFilter();
    whisperFilter.type = "bandpass";
    whisperFilter.Q.value = 1.6;
    whisperFilter.frequency.setValueAtTime(1500, startTime);
    whisperFilter.frequency.linearRampToValueAtTime(1100, startTime + this.loopDurationSeconds - 0.3);

    whisperSource
      .connect(whisperFilter)
      .connect(whisperGain)
      .connect(whisperPanner)
      .connect(this.context.destination);

    whisperSource.start(startTime);

    const tapSource = this.context.createBufferSource();
    tapSource.buffer = this.tapBuffer;
    const tapGain = this.context.createGain();
    tapGain.gain.setValueAtTime(0.68, startTime + this.loopDurationSeconds - 0.38);
    tapGain.gain.linearRampToValueAtTime(0.001, startTime + this.loopDurationSeconds - 0.25);

    const tapPanner = this.context.createStereoPanner();
    tapPanner.pan.setValueAtTime(0.15, startTime + this.loopDurationSeconds - 0.4);

    tapSource.connect(tapGain).connect(tapPanner).connect(this.context.destination);
    tapSource.start(startTime + this.loopDurationSeconds - 0.38);

    if (this.active) {
      const nextStart = startTime + this.loopDurationSeconds;
      this.scheduleHandle = window.setTimeout(() => {
        this.scheduleCycle(nextStart);
      }, Math.max(0, this.loopDurationSeconds * 1000 - 200));
    }
  }

  private async loadBuffer(path: string) {
    const response = await fetch(path);
    const arrayBuffer = await response.arrayBuffer();
    return await this.context.decodeAudioData(arrayBuffer.slice(0));
  }
}
