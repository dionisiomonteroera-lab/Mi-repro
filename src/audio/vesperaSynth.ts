import { Track } from '../types/music';

/**
 * Polyphonic Web Audio ambient/synth engine so playback controls, volume,
 * mute, and track switching produce real, warm musical audio in the browser.
 */
class VesperaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private stepTimer: number | null = null;
  private stepIndex = 0;
  private isPlaying = false;
  private currentTrack: Track | null = null;
  private volume = 0.72;
  private muted = false;

  private ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.value = 1150;
      this.filterNode.Q.value = 0.9;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume * 0.22;

      this.filterNode.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public async resumeIfNeeded() {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore browser autoplay restrictions until explicit gesture
      }
    }
  }

  public setVolume(volPercent: number, muted: boolean) {
    this.volume = Math.max(0, Math.min(1, volPercent / 100));
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      const target = this.muted ? 0 : this.volume * 0.22;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    }
  }

  public start(track: Track) {
    this.currentTrack = track;
    this.isPlaying = true;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    this.stopTimerOnly();
    this.stepIndex = 0;
    this.playStep();

    const stepMs = Math.max(320, Math.round((60 / Math.max(55, track.bpm)) * 1000));
    this.stepTimer = window.setInterval(() => {
      if (this.isPlaying) {
        this.playStep();
      }
    }, stepMs);
  }

  public pause() {
    this.isPlaying = false;
    this.stopTimerOnly();
  }

  private stopTimerOnly() {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }

  private playStep() {
    if (!this.ctx || !this.filterNode || this.ctx.state !== 'running' || !this.currentTrack) {
      return;
    }

    const now = this.ctx.currentTime;
    const base = this.currentTrack.baseFreq;
    const mood = this.currentTrack.mood;

    // Minor 9th / lush modal intervals per mood
    const intervalsByMood: Record<Track['mood'], number[]> = {
      ambient: [1, 1.2, 1.5, 1.8, 2.25, 1.5],
      vinyl: [1, 1.25, 1.5, 1.875, 2.25, 1.5],
      bass: [0.5, 0.5, 0.6, 0.75, 0.5, 0.667],
      nordic: [1, 1.189, 1.498, 1.782, 2.0, 1.498],
      soul: [1, 1.2, 1.498, 1.782, 2.245, 1.335],
    };

    const ratios = intervalsByMood[mood];
    const ratio = ratios[this.stepIndex % ratios.length];
    const freq = base * ratio;

    // Warm pad / plucked Rhodes tone
    const osc = this.ctx.createOscillator();
    const noteGain = this.ctx.createGain();

    osc.type = mood === 'bass' ? 'triangle' : mood === 'vinyl' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    const duration = mood === 'bass' ? 0.48 : 1.45;
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.exponentialRampToValueAtTime(mood === 'bass' ? 0.34 : 0.22, now + 0.06);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(noteGain);
    noteGain.connect(this.filterNode);

    osc.start(now);
    osc.stop(now + duration + 0.05);

    // Subtle root drone every 4 steps
    if (this.stepIndex % 4 === 0 && mood !== 'bass') {
      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(base * 0.5, now);

      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.exponentialRampToValueAtTime(0.18, now + 0.15);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

      subOsc.connect(subGain);
      subGain.connect(this.filterNode);
      subOsc.start(now);
      subOsc.stop(now + 2.5);
    }

    this.stepIndex += 1;
  }
}

export const vesperaAudio = new VesperaAudioEngine();
