/* Short feedback tones: countdown, correct answer, pass, and time expiration. */
const audioEffects = {
    audioContext: null,
    resumeContext() {
        try {
            this.audioContext = this.audioContext || new (window.AudioContext || window.webkitAudioContext)();
            if (this.audioContext.state !== "running")
                this.audioContext.resume().catch(() => { });
        }
        catch (event) { }
    },
    playTone(type, frequencyHz, durationSeconds) {
        const audioContext = this.audioContext;
        if (!audioContext || audioContext.state !== "running")
            return;
        const oscillator = audioContext.createOscillator(), gain = audioContext.createGain(), startedAt = audioContext.currentTime;
        oscillator.type = type;
        oscillator.frequency.value = frequencyHz;
        gain.gain.setValueAtTime(.07, startedAt);
        gain.gain.exponentialRampToValueAtTime(.001, startedAt + durationSeconds);
        oscillator.connect(gain).connect(audioContext.destination);
        oscillator.start(startedAt);
        oscillator.stop(startedAt + durationSeconds);
    },
    playCountdownTone() { this.playTone("sine", 400, .08); },
    playCorrectTone() { this.playTone("sine", 880, .16); },
    playPassTone() { this.playTone("square", 240, .2); },
    playEndTone() { this.playTone("sawtooth", 150, .7); }
};
// Browsers enable audio only after a user interaction.
export { audioEffects };
