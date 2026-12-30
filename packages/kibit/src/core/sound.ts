import type { SoundEffect } from './types.js';
let sharedAudioCtx: AudioContext | null = null;
function getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined')
        return null;
    const Ctx = window.AudioContext ||
        (window as unknown as {
            webkitAudioContext?: typeof AudioContext;
        }).webkitAudioContext;
    if (!Ctx)
        return null;
    if (!sharedAudioCtx) {
        try {
            sharedAudioCtx = new Ctx();
        }
        catch {
            return null;
        }
    }
    if (sharedAudioCtx.state === 'suspended') {
        sharedAudioCtx.resume().catch(() => { });
    }
    return sharedAudioCtx;
}
function scheduleTone(ctx: AudioContext, type: OscillatorType, freqStart: number, freqEnd: number, startOffset: number, duration: number, peakGain: number): void {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
}
export function playAgentSound(sound: SoundEffect | undefined, trigger: 'hover' | 'click' = 'click'): void {
    if (!sound || sound === 'none')
        return;
    const ctx = getAudioContext();
    if (!ctx)
        return;
    const isHover = trigger === 'hover';
    const vol = isHover ? 0.038 : 0.075;
    switch (sound) {
        case 'blip':
            if (isHover) {
                scheduleTone(ctx, 'square', 520, 680, 0, 0.045, vol * 0.7);
            }
            else {
                scheduleTone(ctx, 'square', 587, 587, 0, 0.055, vol * 0.7);
                scheduleTone(ctx, 'square', 880, 920, 0.055, 0.075, vol * 0.65);
            }
            break;
        case 'pop':
            if (isHover) {
                scheduleTone(ctx, 'sine', 360, 560, 0, 0.055, vol);
            }
            else {
                scheduleTone(ctx, 'sine', 290, 740, 0, 0.09, vol * 1.15);
            }
            break;
        case 'chime':
            if (isHover) {
                scheduleTone(ctx, 'triangle', 784, 880, 0, 0.08, vol);
            }
            else {
                scheduleTone(ctx, 'triangle', 659, 659, 0, 0.09, vol);
                scheduleTone(ctx, 'triangle', 988, 1046, 0.065, 0.14, vol * 0.95);
            }
            break;
        case 'coin':
            if (isHover) {
                scheduleTone(ctx, 'square', 740, 880, 0, 0.04, vol * 0.55);
            }
            else {
                scheduleTone(ctx, 'square', 988, 988, 0, 0.065, vol * 0.6);
                scheduleTone(ctx, 'square', 1319, 1319, 0.065, 0.16, vol * 0.58);
            }
            break;
        case 'synth':
            if (isHover) {
                scheduleTone(ctx, 'triangle', 440, 520, 0, 0.07, vol * 0.9);
            }
            else {
                scheduleTone(ctx, 'sawtooth', 330, 495, 0, 0.07, vol * 0.45);
                scheduleTone(ctx, 'triangle', 660, 784, 0.05, 0.12, vol * 0.85);
            }
            break;
    }
}
