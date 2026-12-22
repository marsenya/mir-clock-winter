const PAD = 0.5, LOOP = 48; // должно совпадать с tools/make_assets.py

/* Бесшовная петля через Web Audio. Позиция привязана к часам,
   поэтому на всех устройствах играет один и тот же момент. */
export function createSound(url) {
  let ctx, gain, buffer, on = false;

  async function init() {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iOS: играть и в беззвучном режиме
    ctx.resume(); // вызывается сразу в обработчике нажатия
    if (buffer) return;
    const response = await fetch(url);
    if (!response.ok) throw new Error(response.status);
    buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    const source = ctx.createBufferSource();
    Object.assign(source, { buffer, loop: true, loopStart: PAD, loopEnd: PAD + LOOP });
    source.connect(gain);
    source.start(0, PAD + (Date.now() / 1000) % LOOP);
  }

  return {
    async toggle() {
      await init();
      on = !on;
      gain.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.1);
      return on;
    },
    resume() { if (on) ctx.resume(); },
  };
}
