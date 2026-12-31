/**
 * Sistema de gestión de audio del juego
 * Maneja reproducción, volúmenes y pooling de efectos de sonido y música
 */

import { CONFIG } from '../config.js';

class AudioManager {
    constructor() {
        this.enabled = CONFIG.AUDIO.ENABLED;
        // Preferencia de efectos guardada por el jugador (botón 🔊 Efectos)
        try {
            const saved = typeof localStorage !== 'undefined' && localStorage.getItem('calima.sfxEnabled');
            if (saved === '0' || saved === '1') CONFIG.AUDIO.SFX_ENABLED = saved === '1';
        } catch { /* sin almacenamiento */ }
        this.volumes = CONFIG.AUDIO.VOLUMES;
        this.sounds = new Map();
        this.lastPlayed = new Map();
        this.cooldownMs = CONFIG.AUDIO.COOLDOWN_MS;
        
        // Música de fondo
        this.currentMusic = null;
        this.currentMusicKey = null; // Guardar qué música estaba sonando
        this.nextMusic = null;
        this.musicTracks = new Map();
        this.isFading = false;
        
        // Precargar todos los efectos de sonido
        this.preloadSounds();
        this.preloadMusic();
    }

    preloadSounds() {
        const soundPaths = {
            // Battle
            'battle/attackPunch': 'resources/audio/effects/battle/attackPunch.ogg',
            'battle/attackSword': 'resources/audio/effects/battle/attackSword.ogg',
            
            // Enemies
            'enemies/demon': 'resources/audio/effects/enemies/demon.ogg',
            'enemies/general': 'resources/audio/effects/enemies/general.ogg',
            'enemies/goblin': 'resources/audio/effects/enemies/goblin.ogg',
            'enemies/slime': 'resources/audio/effects/enemies/slime.ogg',
            'enemies/wolf': 'resources/audio/effects/enemies/wolf.ogg',
            
            // Gathering
            'gathering/gatherFish': 'resources/audio/effects/gathering/gatherFish.ogg',
            'gathering/gatherMetal': 'resources/audio/effects/gathering/gatherMetal.ogg',
            'gathering/gatherStone': 'resources/audio/effects/gathering/gatherStone.ogg',
            'gathering/gatherWood': 'resources/audio/effects/gathering/gatherWood.ogg',
            
            // Inventory
            'inventory/equipArmor': 'resources/audio/effects/inventory/equipArmor.ogg',
            'inventory/equipTool': 'resources/audio/effects/inventory/equipTool.ogg',
            'inventory/useBottleOrPotion': 'resources/audio/effects/inventory/useBottleOrPotion.ogg',
            
            // World
            'world/door': 'resources/audio/effects/world/door.ogg',
            'world/openDoor': 'resources/audio/effects/world/openDoor.ogg',
            'world/closeDoor': 'resources/audio/effects/world/closeDoor.ogg',
            
            // Battle effects
            'battle/death': 'resources/audio/effects/battle/death.ogg',
            
            // Weather
            'weather/rain': 'resources/audio/effects/weather/rain.ogg'
        };

        for (const [key, path] of Object.entries(soundPaths)) {
            this.loadSound(key, path);
        }
    }

    loadSound(key, path) {
        // Crear pool de instancias para permitir overlapping
        const pool = [];
        for (let i = 0; i < CONFIG.AUDIO.POOL_SIZE; i++) {
            const audio = new Audio(path);
            audio.preload = 'auto';
            pool.push(audio);
        }
        this.sounds.set(key, pool);
    }

    play(soundKey, category = null, opts = {}) {
        if (!this.enabled || !this.isSfxEnabled()) return false;

        // Verificar cooldown (por sonido; opts.cooldownMs lo alarga para golpes repetidos)
        const now = Date.now();
        const lastTime = this.lastPlayed.get(soundKey) || 0;
        if (now - lastTime < Math.max(this.cooldownMs, opts.cooldownMs || 0)) {
            return false;
        }

        const pool = this.sounds.get(soundKey);
        if (!pool) {
            console.warn(`Sound not found: ${soundKey}`);
            return false;
        }

        // Buscar instancia disponible en el pool
        const audio = pool.find(a => a.paused || a.ended);
        if (!audio) return false; // todas las instancias sonando: no se apila más

        // Calcular volumen
        const categoryVolume = category ? this.volumes[category.toUpperCase()] || 1.0 : 1.0;
        const extra = Number.isFinite(opts.volume) ? opts.volume : 1;
        audio.volume = Math.max(0, Math.min(1, this.volumes.MASTER * categoryVolume * extra));

        // Reproducir
        audio.currentTime = 0;
        audio.play().catch(err => {
            console.warn(`Failed to play ${soundKey}:`, err);
        });

        this.lastPlayed.set(soundKey, now);
        return true;
    }

    /**
     * Efecto sintetizado con WebAudio para los eventos sin archivo de audio
     * (fallo, hechizo, invocación, meditar, recoger, oro, comercio...).
     * notes: [{f: Hz, t: inicio s, d: duración s, type?, to?: Hz final (glissando), g?: ganancia}]
     */
    playSynth(key, notes, opts = {}) {
        if (!this.enabled || !this.isSfxEnabled()) return false;
        const now = Date.now();
        if (now - (this.lastPlayed.get(key) || 0) < Math.max(this.cooldownMs, opts.cooldownMs || 0)) return false;
        const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
        if (!Ctx) return false;
        try {
            this.synthCtx = this.synthCtx || new Ctx();
            const ctx = this.synthCtx;
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});
            const cat = opts.category ? (this.volumes[opts.category.toUpperCase()] ?? 1) : 1;
            const volume = 0.22 * this.volumes.MASTER * cat * (Number.isFinite(opts.volume) ? opts.volume : 1);
            const start = ctx.currentTime + 0.01;
            for (const n of notes) {
                const t = start + (n.t || 0);
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = n.type || 'sine';
                osc.frequency.setValueAtTime(n.f, t);
                if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, t + n.d);
                gain.gain.setValueAtTime(0.0001, t);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume * (n.g ?? 1)), t + Math.min(0.02, n.d / 3));
                gain.gain.exponentialRampToValueAtTime(0.0001, t + n.d);
                osc.connect(gain).connect(ctx.destination);
                osc.start(t);
                osc.stop(t + n.d + 0.05);
            }
            this.lastPlayed.set(key, now);
            return true;
        } catch (err) {
            console.warn(`Failed to play ${key}:`, err);
            return false;
        }
    }

    /**
     * Fanfarria de subida de nivel. No hay archivo de audio para ello: se sintetiza
     * con WebAudio (arpegio Do-Mi-Sol-Do). Respeta los ajustes de efectos de sonido.
     */
    playLevelUp() {
        if (!this.enabled || !this.isSfxEnabled()) return;
        const now = Date.now();
        if (now - (this.lastPlayed.get('levelup') || 0) < this.cooldownMs) return;
        const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
        if (!Ctx) return;
        try {
            this.synthCtx = this.synthCtx || new Ctx();
            const ctx = this.synthCtx;
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});
            const volume = 0.25 * this.volumes.MASTER * (this.volumes.BATTLE ?? 1);
            const start = ctx.currentTime + 0.02;
            [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
                const t = start + i * 0.11;
                const len = i === 3 ? 0.45 : 0.16;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, t);
                gain.gain.setValueAtTime(0.0001, t);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
                osc.connect(gain).connect(ctx.destination);
                osc.start(t);
                osc.stop(t + len + 0.05);
            });
            this.lastPlayed.set('levelup', now);
        } catch (err) {
            console.warn('Failed to play level up sound:', err);
        }
    }

    setVolume(category, volume) {
        category = category.toUpperCase();
        if (this.volumes.hasOwnProperty(category)) {
            this.volumes[category] = Math.max(0, Math.min(1, volume));
        }
    }

    setEnabled(enabled) {
        this.enabled = enabled;
        if (!enabled) {
            this.stopAll();
            this.stopMusic(false);
        }
    }

    setMusicEnabled(enabled) {
        CONFIG.AUDIO.MUSIC_ENABLED = enabled;
        
        if (!enabled) {
            if (this.currentMusic && !this.currentMusic.paused) {
                this.currentMusic.pause();
            }
        } else {
            // Reanudar o iniciar música
            if (this.currentMusic && this.currentMusic.paused) {
                this.currentMusic.play().catch(err => {
                    console.warn('Failed to resume music:', err);
                });
            } else if (this.currentMusicKey) {
                const track = this.musicTracks.get(this.currentMusicKey);
                if (track) {
                    this.startMusic(track, true);
                }
            }
        }
    }

    setSfxEnabled(enabled) {
        CONFIG.AUDIO.SFX_ENABLED = enabled;
        try { localStorage.setItem('calima.sfxEnabled', enabled ? '1' : '0'); } catch { /* sin almacenamiento */ }
    }

    isMusicEnabled() {
        return CONFIG.AUDIO.MUSIC_ENABLED !== false;
    }

    isSfxEnabled() {
        return CONFIG.AUDIO.SFX_ENABLED !== false;
    }

    stopAll() {
        for (const pool of this.sounds.values()) {
            pool.forEach(audio => {
                audio.pause();
                audio.currentTime = 0;
            });
        }
    }

    getEnemySound(enemyType) {
        const soundKey = `enemies/${enemyType}`;
        if (this.sounds.has(soundKey)) {
            return soundKey;
        }
        return `enemies/${CONFIG.AUDIO.FALLBACK_ENEMY_SOUND}`;
    }

    // ==================== SISTEMA DE MÚSICA ====================

    preloadMusic() {
        const musicPaths = {
            'forest': 'resources/audio/music/backgroundForest.ogg',
            'mountain': 'resources/audio/music/backgroundMountain.ogg',
            'village': 'resources/audio/music/backgroundVillage.ogg'
        };

        for (const [key, path] of Object.entries(musicPaths)) {
            const audio = new Audio(path);
            audio.preload = CONFIG.AUDIO.MUSIC.PRELOAD;
            audio.loop = CONFIG.AUDIO.MUSIC.LOOP;
            audio.volume = 0; // Empezar en silencio para fade in
            
            // Manejar error si el archivo no existe (la carpeta music está vacía)
            audio.addEventListener('error', () => {
                console.warn(`Music file not found: ${path}`);
            });
            
            this.musicTracks.set(key, audio);
        }
    }

    playMusic(trackKey, fadeIn = true) {
        // Guardar la clave de la música SIEMPRE para poder reproducirla cuando se active
        this.currentMusicKey = trackKey;
        
        if (!this.enabled || !this.isMusicEnabled()) {
            return;
        }

        const track = this.musicTracks.get(trackKey);
        if (!track) {
            console.warn(`Music track not found: ${trackKey}`);
            return;
        }

        // Si ya está sonando esta pista, no hacer nada
        if (this.currentMusic === track && !track.paused) {
            return;
        }

        if (this.currentMusic && !this.currentMusic.paused) {
            this.crossfade(track, fadeIn);
        } else {
            this.startMusic(track, fadeIn);
        }
    }

    startMusic(track, fadeIn) {
        this.currentMusic = track;
        track.currentTime = 0;
        
        if (fadeIn) {
            track.volume = 0;
            track.play().catch(err => {
                console.warn('Failed to play music:', err);
            });
            this.fadeVolume(track, this.volumes.MUSIC, CONFIG.AUDIO.MUSIC.FADE_DURATION);
        } else {
            track.volume = this.volumes.MASTER * this.volumes.MUSIC;
            track.play().catch(err => {
                console.warn('Failed to play music:', err);
            });
        }
    }

    crossfade(newTrack, fadeIn = true) {
        if (this.isFading) return;
        
        this.isFading = true;
        const oldTrack = this.currentMusic;
        const duration = CONFIG.AUDIO.MUSIC.FADE_DURATION;
        
        // Fade out de la música actual
        this.fadeVolume(oldTrack, 0, duration, () => {
            oldTrack.pause();
            oldTrack.currentTime = 0;
        });

        // Fade in de la nueva música
        newTrack.currentTime = 0;
        newTrack.volume = 0;
        newTrack.play().catch(err => {
            console.warn('Failed to play music:', err);
        });
        
        if (fadeIn) {
            this.fadeVolume(newTrack, this.volumes.MUSIC, duration, () => {
                this.isFading = false;
            });
        } else {
            newTrack.volume = this.volumes.MASTER * this.volumes.MUSIC;
            this.isFading = false;
        }

        this.currentMusic = newTrack;
    }

    fadeVolume(audio, targetVolume, duration, callback = null) {
        const startVolume = audio.volume;
        const volumeDelta = targetVolume - startVolume;
        const startTime = Date.now();

        const fade = () => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            audio.volume = startVolume + (volumeDelta * progress);

            if (progress < 1) {
                requestAnimationFrame(fade);
            } else if (callback) {
                callback();
            }
        };

        requestAnimationFrame(fade);
    }

    stopMusic(fadeOut = true) {
        if (!this.currentMusic) return;

        if (fadeOut) {
            this.fadeVolume(this.currentMusic, 0, CONFIG.AUDIO.MUSIC.FADE_DURATION, () => {
                this.currentMusic.pause();
                this.currentMusic.currentTime = 0;
                this.currentMusic = null;
            });
        } else {
            this.currentMusic.pause();
            this.currentMusic.currentTime = 0;
            this.currentMusic = null;
        }
    }

    pauseMusic() {
        if (this.currentMusic && !this.currentMusic.paused) {
            this.currentMusic.pause();
        }
    }

    resumeMusic() {
        if (this.currentMusic && this.currentMusic.paused) {
            this.currentMusic.play().catch(err => {
                console.warn('Failed to resume music:', err);
            });
        }
    }

    setMusicVolume(volume) {
        this.volumes.MUSIC = Math.max(0, Math.min(1, volume));
        if (this.currentMusic && !this.currentMusic.paused) {
            this.currentMusic.volume = this.volumes.MASTER * this.volumes.MUSIC;
        }
    }

    /**
     * Obtiene la clave de música apropiada según el tipo de mapa
     * @param {string} mapType - Tipo de mapa (city, forest, mountain, dungeon, etc)
     * @returns {string} Clave de la pista de música
     */
    getMusicForMapType(mapType) {
        const mapping = CONFIG.AUDIO.MAP_MUSIC;
        
        // Mapear tipos específicos
        if (mapType === 'city' || mapType === 'town') {
            return mapping.village || 'village';
        }
        if (mapType === 'forest' || mapType === 'field') {
            return mapping.forest || 'forest';
        }
        if (mapType === 'mountain' || mapType === 'dungeon') {
            return mapping.mountain || 'mountain';
        }
        
        // Por defecto
        return mapping.default || 'forest';
    }
}

// Exportar instancia singleton
export const audioManager = new AudioManager();
