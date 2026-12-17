/**
 * 音效管理器 - 处理游戏音效和背景音乐
 */
(function(root){

class SoundManager {
  constructor() {
    this.sounds = {};
    this.enabled = true;
    this.musicVolume = 0.3;
    this.sfxVolume = 0.5;
    this.currentMusic = null;
  }

  // 加载音效
  async loadSound(id, url) {
    try {
      const audio = new Audio();
      audio.src = url;
      audio.preload = 'auto';
      this.sounds[id] = audio;
      return true;
    } catch (e) {
      console.warn(`Failed to load sound: ${id}`, e);
      return false;
    }
  }

  // 播放音效
  playSound(id, volume = 1.0) {
    if (!this.enabled || !this.sounds[id]) return;
    
    try {
      const sound = this.sounds[id].cloneNode();
      sound.volume = this.sfxVolume * volume;
      sound.play().catch(() => {});
    } catch (e) {}
  }

  // 播放背景音乐
  playMusic(id, loop = true) {
    if (!this.enabled || !this.sounds[id]) return;
    
    if (this.currentMusic) {
      this.currentMusic.pause();
      this.currentMusic.currentTime = 0;
    }
    
    try {
      this.currentMusic = this.sounds[id];
      this.currentMusic.loop = loop;
      this.currentMusic.volume = this.musicVolume;
      this.currentMusic.play().catch(() => {});
    } catch (e) {}
  }

  // 停止音乐
  stopMusic() {
    if (this.currentMusic) {
      this.currentMusic.pause();
      this.currentMusic.currentTime = 0;
      this.currentMusic = null;
    }
  }

  // 创建简单的程序化音效（用于无法加载外部音频的情况）
  createBeep(frequency = 440, duration = 0.1, type = 'sine') {
    if (!this.enabled) return;
    
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.frequency.value = frequency;
      osc.type = type;
      gain.gain.value = this.sfxVolume * 0.3;
      
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
      osc.stop(ctx.currentTime + duration);
    } catch (e) {}
  }

  // 预设音效
  playAttack() {
    this.createBeep(300, 0.1, 'square');
  }

  playHit() {
    this.createBeep(200, 0.05, 'sawtooth');
  }

  playSkill() {
    this.createBeep(600, 0.15, 'sine');
    setTimeout(() => this.createBeep(800, 0.1, 'sine'), 50);
  }

  playHeal() {
    this.createBeep(500, 0.1, 'sine');
    setTimeout(() => this.createBeep(700, 0.1, 'sine'), 80);
  }

  playVictory() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => {
      setTimeout(() => this.createBeep(freq, 0.2, 'sine'), i * 150);
    });
  }

  playDefeat() {
    const notes = [400, 350, 300, 250];
    notes.forEach((freq, i) => {
      setTimeout(() => this.createBeep(freq, 0.15, 'square'), i * 100);
    });
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled && this.currentMusic) {
      this.currentMusic.pause();
    }
    return this.enabled;
  }

  setMusicVolume(volume) {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    if (this.currentMusic) {
      this.currentMusic.volume = this.musicVolume;
    }
  }

  setSfxVolume(volume) {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
  }
}

const api = { SoundManager };
if (typeof module !== 'undefined') module.exports = api;
else root.MobaSounds = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
