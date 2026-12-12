export function createAudioManager(AudioContext) {
    let context;

    // Called synchronously from gameplay controls that can provide user activation.
    function activate() {
        if (!AudioContext) return;
        try {
            context ??= new AudioContext();
            if (context.state === 'suspended') {
                context.resume().catch(() => {
                    // The next user gesture can retry if playback was blocked.
                });
            }
        } catch {
            // Audio is optional when context creation or playback is unavailable.
        }
    }

    function tone(type, frequency, start, duration, volume, endFrequency) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = type;
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.frequency.setValueAtTime(frequency, start);
        if (endFrequency !== undefined) {
            oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
        }
        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        oscillator.onended = () => {
            oscillator.disconnect();
            gain.disconnect();
        };
        oscillator.start(start);
        oscillator.stop(start + duration);
    }

    function play(type, player) {
        if (!context || context.state === 'closed') return;
        try {
            const now = context.currentTime;
            if (type === 'move') {
                tone('sine', player === 'X' ? 440 : 554.37, now, 0.12, 0.1);
            } else if (type === 'tick') {
                tone('triangle', 800, now, 0.05, 0.05);
            } else if (type === 'win') {
                [523.25, 659.25, 783.99, 1046.50].forEach((frequency, index) => {
                    tone('sine', frequency, now + index * 0.08, 0.2, 0.1);
                });
            } else if (type === 'lose') {
                tone('sawtooth', 300, now, 0.4, 0.1, 120);
            }
        } catch {
            // Sound failures leave the game controls and timers usable.
        }
    }

    return {activate, play};
}
