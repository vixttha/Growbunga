import { Impact } from '../game/arena.ts'

export class Sound {
  enabled = true
  private context?: AudioContext
  private audioUnavailable = false
  private lastLine = -10
  start() {
    if (!this.enabled || this.audioUnavailable) return
    try {
      const AudioCtor = window.AudioContext
      if (!AudioCtor) {
        this.audioUnavailable = true
        return
      }
      this.context ??= new AudioCtor()
      void this.context.resume().catch(() => {
        this.audioUnavailable = true
      })
    } catch {
      this.audioUnavailable = true
      this.context = undefined
    }
  }
  stop() {
    try {
      window.speechSynthesis?.cancel()
    } catch {
      // Ignore speech synthesis errors on restricted environments.
    }
    try {
      void this.context?.suspend().catch(() => {})
    } catch {
      // Ignore suspend errors.
    }
  }
  speak(line: string) {
    if (!this.enabled || typeof window === 'undefined' || !window.speechSynthesis) return
    try {
      const synth = window.speechSynthesis
      const voices = synth.getVoices().filter((v) => v.localService && v.lang.startsWith('en'))
      // GB-18: offline-safe — do not send text to nonlocal/cloud voices.
      if (!voices.length) return
      synth.cancel()
      const voice = new SpeechSynthesisUtterance(line)
      voice.voice = voices.find((v) => /David|Mark|George/i.test(v.name)) ?? voices[0]
      voice.pitch = 0.63
      voice.rate = 1.04
      voice.volume = 0.83
      synth.speak(voice)
    } catch {
      // Gracefully degrade if TTS fails.
    }
  }
  impact(event: Impact, time: number) {
    if (!this.enabled) return
    const ctx = this.context
    if (ctx && !this.audioUnavailable && event.firstInSwing) {
      try {
        const now = ctx.currentTime
        const isKill = event.swingKills > 0
        const tone = ctx.createOscillator()
        const amp = ctx.createGain()
        tone.type = isKill ? 'sawtooth' : 'triangle'
        tone.frequency.setValueAtTime(isKill ? 260 : 160, now)
        tone.frequency.exponentialRampToValueAtTime(37, now + 0.16)
        amp.gain.setValueAtTime(0.15, now)
        amp.gain.exponentialRampToValueAtTime(0.001, now + 0.25)
        tone.connect(amp).connect(ctx.destination)
        tone.start(now)
        tone.stop(now + 0.26)
        const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate)
        const samples = buffer.getChannelData(0)
        for (let i = 0; i < samples.length; i++)
          samples[i] = (Math.random() - 0.5) * (1 - i / samples.length) ** 3
        const noise = ctx.createBufferSource()
        noise.buffer = buffer
        noise.connect(amp)
        noise.start(now)
      } catch {
        this.audioUnavailable = true
      }
    }
    if (
      event.firstInSwing &&
      event.swingKills > 0 &&
      event.attacker.player &&
      (time < this.lastLine || time - this.lastLine > 2.7)
    ) {
      this.lastLine = time
      const lines = [
        'The skyline has changed forever.',
        'An absolute unit.',
        'The city will never recover.',
        'The neck has entered orbit.',
      ]
      this.speak(
        event.swingKills > 1
          ? event.swingKills + ' down. The prophecy is real.'
          : event.part === 4
            ? lines[3]
            : lines[event.attacker.kills % 3],
      )
    }
  }
}
