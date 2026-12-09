/**
 * Web Audio playback for short mp3 clips. One shared AudioContext and master
 * gain; clips are fetched and decoded once, then cached.
 *
 * Browsers keep audio suspended until a user gesture, so call `unlock()` from
 * an input handler before expecting sound.
 */

let context: AudioContext | null = null;
let master: GainNode | null = null;
const buffers = new Map<string, Promise<AudioBuffer>>();

function getContext() {
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.connect(context.destination);
  }
  return { context, master: master! };
}

export async function unlock() {
  const { context } = getContext();
  if (context.state !== "running") await context.resume();
}

export function setSuspended(suspended: boolean) {
  if (!context) return;
  if (suspended) void context.suspend();
  else void context.resume();
}

/** Fades all audio out or back in. */
export function setMuted(muted: boolean, fade = 0.3) {
  const { context, master } = getContext();
  const now = context.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.linearRampToValueAtTime(muted ? 0 : 1, now + fade);
}

function load(url: string) {
  let buffer = buffers.get(url);
  if (!buffer) {
    const { context } = getContext();
    buffer = fetch(url)
      .then((res) => res.arrayBuffer())
      .then((data) => context.decodeAudioData(data));
    buffers.set(url, buffer);
  }
  return buffer;
}

/** Fetches and decodes a clip ahead of time, so its first play has no delay. */
export function preload(url: string) {
  void load(url);
}

const reversed = new Map<string, Promise<AudioBuffer>>();

/** A clip's buffer played backwards, like rewinding tape. Cached. */
function loadReversed(url: string) {
  let buffer = reversed.get(url);
  if (!buffer) {
    buffer = load(url).then((forward) => {
      const { context } = getContext();
      const backward = context.createBuffer(forward.numberOfChannels, forward.length, forward.sampleRate);
      for (let c = 0; c < forward.numberOfChannels; c++) backward.copyToChannel(forward.getChannelData(c).slice().reverse(), c);
      return backward;
    });
    reversed.set(url, buffer);
  }
  return buffer;
}

/**
 * Plays a clip once, for scene events, optionally backwards. Returns a
 * function that fades it out early.
 */
export async function play(url: string, volume = 1, { reverse = false } = {}) {
  const { context, master } = getContext();
  const source = context.createBufferSource();
  source.buffer = await (reverse ? loadReversed(url) : load(url));

  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(master);
  source.start();

  return (fadeOut = 0.15) => {
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + fadeOut);
    source.stop(now + fadeOut);
  };
}

type LoopOptions = {
  volume: number;
  /** Seamless loop window within the clip, in seconds. */
  loopStart: number;
  loopEnd: number;
  fadeIn?: number;
};

/** Loops a clip; returns a function that fades it out and stops it. */
export async function loop(url: string, { volume, loopStart, loopEnd, fadeIn = 2 }: LoopOptions) {
  const { context, master } = getContext();
  const source = context.createBufferSource();
  source.buffer = await load(url);
  source.loop = true;
  source.loopStart = loopStart;
  source.loopEnd = loopEnd;

  const gain = context.createGain();
  gain.gain.setValueAtTime(0, context.currentTime);
  gain.gain.linearRampToValueAtTime(volume, context.currentTime + fadeIn);
  source.connect(gain).connect(master);
  source.start(0, loopStart);

  return (fadeOut = 0.5) => {
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + fadeOut);
    source.stop(now + fadeOut);
  };
}
