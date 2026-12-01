import type { GameSettings } from '../types/persistence';
import { DEFAULT_SETTINGS } from './settingsStorage';

/**
 * Procedural Web Audio API sound engine for IMP-01.
 * Ensures audio settings (master, sfx, music, enabled) produce real
 * audible effects without inventing non-existent external audio files.
 */
class AudioManager {
  private ctx: AudioContext | null = null;
  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private musicOsc: OscillatorNode | null = null;
  private musicSubOsc: OscillatorNode | null = null;
  private musicGain: GainNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public applySettings(next: GameSettings): void {
    this.settings = { ...next };
    if (this.musicGain && this.ctx) {
      const targetGain = this.getEffectiveMusicVolume() * 0.08;
      this.musicGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.06);
    }
    if (!next.audioEnabled || next.masterVolume === 0 || next.musicVolume === 0) {
      this.stopAmbientPreview();
    }
  }

  public getEffectiveSfxVolume(): number {
    if (!this.settings.audioEnabled) return 0;
    return this.settings.masterVolume * this.settings.sfxVolume;
  }

  public getEffectiveMusicVolume(): number {
    if (!this.settings.audioEnabled) return 0;
    return this.settings.masterVolume * this.settings.musicVolume;
  }

  public playUiHover(): void {
    const vol = this.getEffectiveSfxVolume();
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);

    gain.gain.setValueAtTime(vol * 0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playUiConfirm(): void {
    const vol = this.getEffectiveSfxVolume();
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.08);

    gain.gain.setValueAtTime(vol * 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public isAmbientPreviewActive(): boolean {
    return this.musicOsc !== null;
  }

  public toggleAmbientPreview(): boolean {
    if (this.musicOsc) {
      this.stopAmbientPreview();
      return false;
    }
    const vol = this.getEffectiveMusicVolume();
    if (vol <= 0.001) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;

    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(210, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol * 0.08, now + 0.25);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(55, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(82.41, now);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);

    this.musicOsc = osc1;
    this.musicSubOsc = osc2;
    this.musicGain = gain;
    return true;
  }

  public stopAmbientPreview(): void {
    if (this.musicOsc) {
      try {
        this.musicOsc.stop();
        this.musicOsc.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.musicOsc = null;
    }
    if (this.musicSubOsc) {
      try {
        this.musicSubOsc.stop();
        this.musicSubOsc.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.musicSubOsc = null;
    }
    if (this.musicGain) {
      try {
        this.musicGain.disconnect();
      } catch {
        // Ignore
      }
      this.musicGain = null;
    }
  }
}

export const audioManager = new AudioManager();
