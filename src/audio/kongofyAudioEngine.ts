import { AudioProfile, AudioQuality } from '../types/music';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const SCALE_INTERVALS: Record<AudioProfile['scale'], number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11, 12],
  minor: [0, 2, 3, 5, 7, 8, 10, 12],
  pentatonic: [0, 2, 4, 7, 9, 12, 14, 16],
  dorian: [0, 2, 3, 5, 7, 9, 10, 12],
};

// Classic Congolese Rumba / Sebene I - IV - V - IV harmonic pattern
const CHORD_ROOT_OFFSETS = [0, 5, 7, 5];

export type AudioEngineStatus = 'idle' | 'ready' | 'interrupted' | 'error';

export interface AudioEngineStatusSnapshot {
  status: AudioEngineStatus;
  error: string | null;
}

type StatusListener = (snapshot: AudioEngineStatusSnapshot) => void;

class KongofyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private step = 0;
  private volume = 0.8;
  private muted = false;
  private quality: AudioQuality = 'high';
  private currentProfile: AudioProfile | null = null;
  private running = false;
  private status: AudioEngineStatus = 'idle';
  private lastError: string | null = null;
  private listeners = new Set<StatusListener>();
  private visibilityBound = false;

  private emitStatus(status: AudioEngineStatus, error: string | null = null) {
    if (this.status === status && this.lastError === error) return;
    this.status = status;
    this.lastError = error;
    const snap: AudioEngineStatusSnapshot = { status, error };
    this.listeners.forEach((listener) => {
      try {
        listener(snap);
      } catch {
        // Ignore listener errors so audio engine remains stable
      }
    });
  }

  public onStatusChange(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener({ status: this.status, error: this.lastError });
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getStatusSnapshot(): AudioEngineStatusSnapshot {
    return { status: this.status, error: this.lastError };
  }

  private bindVisibilityListener() {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.running && this.ctx) {
        if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
          void this.ctx
            .resume()
            .then(() => {
              if (this.running) this.emitStatus('ready', null);
            })
            .catch(() => {
              this.emitStatus('interrupted', 'AUDIO_INTERRUPTED');
            });
        }
      }
    });
  }

  private ensureContext(): boolean {
    if (typeof window === 'undefined') return false;
    this.bindVisibilityListener();

    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          this.emitStatus('error', 'WEB_AUDIO_UNSUPPORTED');
          return false;
        }
        this.ctx = new AudioCtx();
        this.ctx.onstatechange = () => {
          if (!this.ctx) return;
          const state = this.ctx.state as string;
          if (state === 'running' && this.running) {
            this.emitStatus('ready', null);
          } else if ((state === 'suspended' || state === 'interrupted') && this.running) {
            this.emitStatus('interrupted', 'AUDIO_INTERRUPTED');
          } else if (state === 'closed') {
            this.ctx = null;
            this.masterGain = null;
            if (this.running) {
              this.emitStatus('error', 'AUDIO_CONTEXT_CLOSED');
            }
          }
        };
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume * 0.32;
        this.masterGain.connect(this.ctx.destination);
      }

      if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
        void this.ctx
          .resume()
          .then(() => {
            if (this.running) this.emitStatus('ready', null);
          })
          .catch(() => {
            this.emitStatus('interrupted', 'AUDIO_INTERRUPTED');
          });
      } else {
        this.emitStatus('ready', null);
      }
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AUDIO_INIT_FAILED';
      this.emitStatus('error', msg);
      return false;
    }
  }

  public setVolume(vol: number, muted: boolean) {
    this.volume = Math.min(1, Math.max(0, vol));
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      try {
        this.masterGain.gain.setTargetAtTime(
          this.muted ? 0 : this.volume * 0.32,
          this.ctx.currentTime,
          0.04,
        );
      } catch {
        // Ignore gain scheduling failures on closing context
      }
    }
  }

  public setAudioQuality(quality: AudioQuality) {
    this.quality = quality;
  }

  public start(profile: AudioProfile) {
    this.stop();
    this.currentProfile = profile;
    if (!this.ensureContext() || !this.ctx || !this.masterGain) {
      return;
    }

    this.running = true;
    this.step = 0;

    // 16th-note pulse for authentic Congolese guitar & clave syncopation
    const stepMs = Math.max(95, Math.round((60 / profile.bpm / 4) * 1000));

    this.safeTick();
    this.timerId = window.setInterval(() => {
      if (this.running) {
        this.safeTick();
      }
    }, stepMs);
  }

  public async retry(): Promise<boolean> {
    if (!this.currentProfile) return false;
    try {
      if (this.ctx && (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted')) {
        await this.ctx.resume();
      }
      this.start(this.currentProfile);
      return this.status === 'ready';
    } catch (err) {
      this.emitStatus('error', err instanceof Error ? err.message : 'AUDIO_RETRY_FAILED');
      return false;
    }
  }

  public stop() {
    this.running = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.status !== 'error') {
      this.emitStatus('idle', null);
    }
  }

  private safeTick() {
    try {
      this.tick();
    } catch (err) {
      this.emitStatus('error', err instanceof Error ? err.message : 'AUDIO_PLAYBACK_ERROR');
      this.stop();
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    gainPeak: number,
    filterFreq = 2400,
  ) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    const qualityScale = this.quality === 'standard' ? 0.72 : this.quality === 'lossless' ? 1.45 : 1;
    const effectiveFilter = Math.min(8200, Math.round(filterFreq * qualityScale));

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(effectiveFilter, now);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(280, effectiveFilter * 0.45),
      now + durationSec,
    );

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playPercussion(accent: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.045);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = accent ? 3600 : 5200;
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(accent ? 0.14 : 0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }

  private tick() {
    if (!this.currentProfile) return;
    const { rootMidi, scale, groove } = this.currentProfile;
    const intervals = SCALE_INTERVALS[scale];
    const barIndex = Math.floor(this.step / 16) % CHORD_ROOT_OFFSETS.length;
    const stepInBar = this.step % 16;
    const chordOffset = CHORD_ROOT_OFFSETS[barIndex];

    if (groove === 'podcast') {
      // Calm studio ambient Rhodes-like chord every 16 steps
      if (stepInBar === 0) {
        const root = rootMidi + chordOffset;
        this.playTone(midiToFreq(root), 1.8, 'sine', 0.16, 1100);
        this.playTone(midiToFreq(root + intervals[2]), 1.6, 'triangle', 0.09, 1200);
        this.playTone(midiToFreq(root + intervals[4]), 1.6, 'sine', 0.08, 1200);
      } else if (stepInBar === 8) {
        const root = rootMidi + chordOffset + 12;
        this.playTone(midiToFreq(root + intervals[1]), 0.85, 'sine', 0.06, 1000);
      }
      this.step++;
      return;
    }

    // Bassline (warm Rumba / Afropop bass on syncopated beats 0, 6, 8, 14)
    if (stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 14) {
      const bassMidi = rootMidi - 12 + chordOffset + (stepInBar === 14 ? intervals[4] - 12 : 0);
      this.playTone(midiToFreq(bassMidi), 0.36, 'triangle', 0.28, 700);
    }

    // Lead Congolese Mi-Solo Guitar Arpeggio
    const isSebene = groove === 'sebene' || groove === 'ndombolo';
    const guitarPattern = isSebene
      ? [0, 2, 4, 2, 5, 4, 2, 4, 0, 3, 5, 3, 6, 4, 2, 1]
      : [0, -1, 2, 4, -1, 2, 5, -1, 4, -1, 2, 4, 0, -1, 3, -1];

    const degree = guitarPattern[stepInBar];
    if (degree >= 0) {
      const noteMidi = rootMidi + 12 + chordOffset + intervals[degree % intervals.length];
      this.playTone(
        midiToFreq(noteMidi),
        isSebene ? 0.22 : 0.34,
        groove === 'acoustic' || groove === 'gospel' ? 'triangle' : 'sine',
        isSebene ? 0.17 : 0.15,
        isSebene ? 3200 : 2100,
      );
    }

    // Warm backing chord pad on beat 1
    if (stepInBar === 0) {
      const chordRoot = rootMidi + chordOffset;
      this.playTone(midiToFreq(chordRoot + intervals[2]), 0.9, 'sine', 0.08, 1300);
      this.playTone(midiToFreq(chordRoot + intervals[4]), 0.9, 'sine', 0.07, 1300);
    }

    // Clave / Shaker percussion (classic Congolese 3-2 clave accents)
    const claveHits = [0, 3, 6, 10, 12];
    if (claveHits.includes(stepInBar)) {
      this.playPercussion(stepInBar === 0 || stepInBar === 10);
    } else if (stepInBar % 2 === 0 && (isSebene || groove === 'afropop')) {
      this.playPercussion(false);
    }

    this.step++;
  }
}

export const kongofyAudioEngine = new KongofyAudioEngine();
