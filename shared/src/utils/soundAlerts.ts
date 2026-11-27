/**
 * Sound Alerts Utility using Web Audio API
 * Generates continuous alarms, chimes, and notification sounds without external audio dependencies.
 */

class SoundAlertService {
  private audioCtx: AudioContext | null = null;
  private alarmInterval: any = null;
  private isAlarmPlaying = false;

  private getAudioContext(): AudioContext | null {
    try {
      if (!this.audioCtx) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          this.audioCtx = new AudioContextClass();
        }
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
      return this.audioCtx;
    } catch (e) {
      console.warn('Web Audio API not supported or blocked:', e);
      return null;
    }
  }

  /**
   * Play a single pleasant beep / chime sound
   */
  public playBeep(freq = 880, type: OscillatorType = 'sine', duration = 0.25, volume = 0.3) {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (err) {
      console.warn('Failed to play beep:', err);
    }
  }

  /**
   * Play a multi-tone pleasant chime
   */
  public playChime() {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, index) => {
      setTimeout(() => {
        this.playBeep(freq, 'sine', 0.4, 0.25);
      }, index * 120);
    });
  }

  /**
   * Start a continuous alarm loop (rings until stopAlarm is called)
   */
  public startContinuousAlarm(pattern: 'timer' | 'checkin' | 'lunch' = 'timer') {
    if (this.isAlarmPlaying) return;
    this.isAlarmPlaying = true;

    const ring = () => {
      if (!this.isAlarmPlaying) return;
      if (pattern === 'timer') {
        // High attention dual-beep pattern
        this.playBeep(880, 'triangle', 0.15, 0.35);
        setTimeout(() => {
          if (this.isAlarmPlaying) this.playBeep(1174.66, 'triangle', 0.2, 0.35);
        }, 180);
      } else if (pattern === 'lunch') {
        // Distinct warm dining / lunch gong chime melody (C5 -> E5 -> G5 -> C6 -> A5)
        this.playBeep(523.25, 'sine', 0.3, 0.35);
        setTimeout(() => {
          if (this.isAlarmPlaying) this.playBeep(659.25, 'sine', 0.3, 0.35);
        }, 140);
        setTimeout(() => {
          if (this.isAlarmPlaying) this.playBeep(783.99, 'sine', 0.3, 0.35);
        }, 280);
        setTimeout(() => {
          if (this.isAlarmPlaying) this.playBeep(1046.5, 'sine', 0.45, 0.35);
        }, 420);
        setTimeout(() => {
          if (this.isAlarmPlaying) this.playBeep(880.0, 'sine', 0.5, 0.3);
        }, 580);
      } else {
        // Periodic check-in 3-tone chime
        this.playBeep(659.25, 'sine', 0.2, 0.3);
        setTimeout(() => {
          if (this.isAlarmPlaying) this.playBeep(830.61, 'sine', 0.2, 0.3);
        }, 150);
        setTimeout(() => {
          if (this.isAlarmPlaying) this.playBeep(987.77, 'sine', 0.3, 0.3);
        }, 300);
      }
    };

    ring();
    const intervalMs = pattern === 'timer' ? 1200 : pattern === 'lunch' ? 2400 : 2000;
    this.alarmInterval = setInterval(ring, intervalMs);
  }

  /**
   * Stop any actively playing continuous alarm
   */
  public stopAlarm() {
    this.isAlarmPlaying = false;
    if (this.alarmInterval) {
      clearInterval(this.alarmInterval);
      this.alarmInterval = null;
    }
  }

  /**
   * Play a distinct studio siren sound (oscillating sweeping tone)
   * Used for break start/end and shift end alerts.
   */
  public playSiren(duration = 2.4, volume = 0.45) {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      const now = ctx.currentTime;

      // 2 smooth wailing siren cycles: 550Hz -> 920Hz -> 550Hz -> 920Hz -> 550Hz
      osc.frequency.setValueAtTime(550, now);
      osc.frequency.linearRampToValueAtTime(920, now + 0.6);
      osc.frequency.linearRampToValueAtTime(550, now + 1.2);
      osc.frequency.linearRampToValueAtTime(920, now + 1.8);
      osc.frequency.linearRampToValueAtTime(550, now + duration);

      // Smooth attack and decay envelope
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.15);
      gain.gain.setValueAtTime(volume, now + duration - 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration);
    } catch (err) {
      console.warn('Failed to play siren:', err);
    }
  }

  /**
   * Play a crisp, pleasant notification sound (2-tone chime ping)
   */
  public playNotificationSound(volume = 0.35) {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(880, now); // A5
      gain1.gain.setValueAtTime(volume, now);
      gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.25);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1318.51, now + 0.08); // E6
      gain2.gain.setValueAtTime(volume * 0.9, now + 0.08);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.08);
      osc2.stop(now + 0.42);
    } catch (err) {
      console.warn('Failed to play notification sound:', err);
    }
  }

  public isPlaying(): boolean {
    return this.isAlarmPlaying;
  }
}

export const soundAlerts = new SoundAlertService();
