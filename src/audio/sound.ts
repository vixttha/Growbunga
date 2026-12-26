import { Impact } from '../game/arena.ts'

export class Sound {
  enabled = true
  private context?: AudioContext
  private lastLine = -10
  start() {
    if (!this.enabled) return
    this.context ??= new AudioContext()
    void this.context.resume()
  }
  stop() {
    window.speechSynthesis?.cancel()
    void this.context?.suspend()
  }
  speak(line: string) {
    if (!this.enabled || !window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const voice = new SpeechSynthesisUtterance(line)
    const voices = window.speechSynthesis
      .getVoices()
      .filter((v) => v.localService && v.lang.startsWith('en'))
    if (voices.length) voice.voice = voices.find((v) => /David|Mark|George/i.test(v.name)) ?? voices[0]
    voice.pitch = 0.63
    voice.rate = 1.04
    voice.volume = 0.83
    window.speechSynthesis.speak(voice)
  }
  impact(event: Impact, time: number) {
    const ctx = this.context
    if (!ctx || !this.enabled) return
    const now = ctx.currentTime
    const tone = ctx.createOscillator()
    const amp = ctx.createGain()
    tone.type = event.kills ? 'sawtooth' : 'triangle'
    tone.frequency.setValueAtTime(event.kills ? 260 : 160, now)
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
    if (event.kills && event.attacker.player && (time < this.lastLine || time - this.lastLine > 2.7)) {
      this.lastLine = time
      const lines = [
        'The skyline has changed forever.',
        'An absolute unit.',
        'The city will never recover.',
        'The neck has entered orbit.',
      ]
      this.speak(
        event.kills > 1
          ? event.kills + ' down. The prophecy is real.'
          : event.part === 4
            ? lines[3]
            : lines[event.attacker.kills % 3],
      )
    }
  }
}
