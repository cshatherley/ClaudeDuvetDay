// Hands the microphone over in 20 ms pieces, 16-bit, at whatever rate the page runs at.
registerProcessor('mic', class extends AudioWorkletProcessor {
  constructor() { super(); this.n = Math.round(sampleRate / 50); this.b = new Int16Array(this.n); this.i = 0; }
  process([input]) { const x = input[0]; for (let k = 0; k < 128; k++) { const s = x ? Math.max(-1, Math.min(1, x[k])) : 0; this.b[this.i++] = s * 32767; if (this.i === this.n) { this.port.postMessage(this.b.buffer, [this.b.buffer]); this.b = new Int16Array(this.n); this.i = 0; } } return true; }
});
