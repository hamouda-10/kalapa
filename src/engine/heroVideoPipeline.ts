import { ASSETS, COLORS } from '../data/kalapaData';
import { clamp, getHeroFrameRect } from './mathUtils';

export const HERO_SPLIT = 0.66;

const ENCODER_WORKER_CODE = `
let canvas = null;
let ctx = null;
self.onmessage = async (e) => {
  const { clip, index, total, bitmap } = e.data;
  try {
    const w = bitmap.width;
    const h = bitmap.height;
    if (!canvas || canvas.width !== w || canvas.height !== h) {
      canvas = new OffscreenCanvas(w, h);
      ctx = canvas.getContext('2d', { willReadFrequently: true });
    }
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
    self.postMessage({ clip, index, total, blob });
  } catch (err) {
    try { bitmap.close(); } catch (_) {}
    self.postMessage({ clip, index, total, error: String(err) });
  }
};
`;

const DEMUX_WORKER_CODE = `
const ENCODER_CODE = ${JSON.stringify(ENCODER_WORKER_CODE)};

function readU32(view, off) { return view.getUint32(off, false); }
function readU16(view, off) { return view.getUint16(off, false); }
function readU64(view, off) {
  const hi = view.getUint32(off, false);
  const lo = view.getUint32(off + 4, false);
  return hi * 4294967296 + lo;
}
function fourcc(bytes, off) {
  return String.fromCharCode(bytes[off], bytes[off+1], bytes[off+2], bytes[off+3]);
}

function findBoxes(bytes, start, end, targetTypes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = [];
  let pos = start;
  while (pos + 8 <= end) {
    let size = readU32(view, pos);
    const type = fourcc(bytes, pos + 4);
    let header = 8;
    if (size === 1 && pos + 16 <= end) {
      size = readU64(view, pos + 8);
      header = 16;
    } else if (size === 0) {
      size = end - pos;
    }
    if (size < header || pos + size > end) break;
    if (!targetTypes || targetTypes.includes(type)) {
      out.push({ type, start: pos, dataStart: pos + header, end: pos + size });
    }
    pos += size;
  }
  return out;
}

function parseMoov(bytes, moovStart, moovEnd) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const traks = findBoxes(bytes, moovStart, moovEnd, ['trak']);
  for (const trak of traks) {
    const mdia = findBoxes(bytes, trak.dataStart, trak.end, ['mdia'])[0];
    if (!mdia) continue;
    const hdlr = findBoxes(bytes, mdia.dataStart, mdia.end, ['hdlr'])[0];
    if (!hdlr) continue;
    const handlerType = fourcc(bytes, hdlr.dataStart + 8);
    if (handlerType !== 'vide') continue;

    const mdhd = findBoxes(bytes, mdia.dataStart, mdia.end, ['mdhd'])[0];
    let timescale = 60000;
    if (mdhd) {
      const ver = bytes[mdhd.dataStart];
      timescale = ver === 1 ? readU32(view, mdhd.dataStart + 20) : readU32(view, mdhd.dataStart + 12);
    }

    const minf = findBoxes(bytes, mdia.dataStart, mdia.end, ['minf'])[0];
    if (!minf) continue;
    const stbl = findBoxes(bytes, minf.dataStart, minf.end, ['stbl'])[0];
    if (!stbl) continue;

    const stsd = findBoxes(bytes, stbl.dataStart, stbl.end, ['stsd'])[0];
    const stsz = findBoxes(bytes, stbl.dataStart, stbl.end, ['stsz'])[0];
    const stsc = findBoxes(bytes, stbl.dataStart, stbl.end, ['stsc'])[0];
    const stco = findBoxes(bytes, stbl.dataStart, stbl.end, ['stco'])[0];
    const co64 = findBoxes(bytes, stbl.dataStart, stbl.end, ['co64'])[0];
    const stss = findBoxes(bytes, stbl.dataStart, stbl.end, ['stss'])[0];
    const stts = findBoxes(bytes, stbl.dataStart, stbl.end, ['stts'])[0];

    if (!stsd || !stsz || !stsc || (!stco && !co64)) continue;

    // Parse stsd
    const entryStart = stsd.dataStart + 8;
    const entrySize = readU32(view, entryStart);
    const entryType = fourcc(bytes, entryStart + 4);
    const codedWidth = readU16(view, entryStart + 32);
    const codedHeight = readU16(view, entryStart + 34);
    const childBoxes = findBoxes(bytes, entryStart + 86, entryStart + entrySize);
    let codec = '';
    let description = null;

    for (const cb of childBoxes) {
      if (cb.type === 'avcC') {
        description = bytes.slice(cb.dataStart, cb.end);
        const profile = description[1].toString(16).padStart(2, '0');
        const compat = description[2].toString(16).padStart(2, '0');
        const level = description[3].toString(16).padStart(2, '0');
        codec = 'avc1.' + profile + compat + level;
        break;
      } else if (cb.type === 'hvcC') {
        description = bytes.slice(cb.dataStart, cb.end);
        codec = entryType === 'hev1' ? 'hev1.1.6.L120.90' : 'hvc1.1.6.L120.90';
        break;
      }
    }
    if (!codec || !description) continue;

    // stsz
    const sampleSizeConst = readU32(view, stsz.dataStart + 4);
    const sampleCount = readU32(view, stsz.dataStart + 8);
    const sizes = new Uint32Array(sampleCount);
    if (sampleSizeConst !== 0) {
      sizes.fill(sampleSizeConst);
    } else {
      let off = stsz.dataStart + 12;
      for (let i = 0; i < sampleCount; i++) {
        sizes[i] = readU32(view, off);
        off += 4;
      }
    }

    // stco / co64
    let chunkOffsets = [];
    if (stco) {
      const count = readU32(view, stco.dataStart + 4);
      let off = stco.dataStart + 8;
      for (let i = 0; i < count; i++) {
        chunkOffsets.push(readU32(view, off));
        off += 4;
      }
    } else if (co64) {
      const count = readU32(view, co64.dataStart + 4);
      let off = co64.dataStart + 8;
      for (let i = 0; i < count; i++) {
        chunkOffsets.push(readU64(view, off));
        off += 8;
      }
    }

    // stsc
    const stscCount = readU32(view, stsc.dataStart + 4);
    const stscEntries = [];
    let scOff = stsc.dataStart + 8;
    for (let i = 0; i < stscCount; i++) {
      stscEntries.push({
        firstChunk: readU32(view, scOff),
        samplesPerChunk: readU32(view, scOff + 4),
      });
      scOff += 12;
    }

    // stss (keyframes, 1-indexed)
    const keySet = new Set();
    if (stss) {
      const kCount = readU32(view, stss.dataStart + 4);
      let kOff = stss.dataStart + 8;
      for (let i = 0; i < kCount; i++) {
        keySet.add(readU32(view, kOff) - 1);
        kOff += 4;
      }
    } else {
      for (let i = 0; i < sampleCount; i++) keySet.add(i);
    }

    // stts (durations)
    const durations = new Uint32Array(sampleCount);
    if (stts) {
      const tCount = readU32(view, stts.dataStart + 4);
      let tOff = stts.dataStart + 8;
      let sIdx = 0;
      for (let i = 0; i < tCount; i++) {
        const cnt = readU32(view, tOff);
        const dur = readU32(view, tOff + 4);
        tOff += 8;
        for (let j = 0; j < cnt && sIdx < sampleCount; j++) {
          durations[sIdx++] = dur;
        }
      }
    } else {
      durations.fill(Math.round(timescale / 60));
    }

    // Build samples list
    const samples = [];
    let sampleIdx = 0;
    let pts = 0;
    for (let c = 0; c < chunkOffsets.length && sampleIdx < sampleCount; c++) {
      const chunkNum = c + 1;
      let spc = 1;
      for (let e = 0; e < stscEntries.length; e++) {
        if (chunkNum >= stscEntries[e].firstChunk) spc = stscEntries[e].samplesPerChunk;
        else break;
      }
      let offset = chunkOffsets[c];
      for (let s = 0; s < spc && sampleIdx < sampleCount; s++) {
        const size = sizes[sampleIdx];
        const dur = durations[sampleIdx] || Math.round(timescale / 60);
        samples.push({
          index: sampleIdx,
          offset,
          size,
          isKey: keySet.has(sampleIdx) || sampleIdx === 0,
          timestamp: Math.round((pts / timescale) * 1e6),
          duration: Math.round((dur / timescale) * 1e6),
        });
        offset += size;
        pts += dur;
        sampleIdx++;
      }
    }

    return { codec, description, codedWidth, codedHeight, samples };
  }
  return null;
}

function locateMoovInBuffer(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i <= bytes.length - 8; i++) {
    if (
      bytes[i + 4] === 0x6d && // m
      bytes[i + 5] === 0x6f && // o
      bytes[i + 6] === 0x6f && // o
      bytes[i + 7] === 0x76    // v
    ) {
      const size = readU32(view, i);
      if (size >= 16 && i + size <= bytes.length) {
        return { start: i + 8, end: i + size };
      }
    }
  }
  return null;
}

const encBlobUrl = URL.createObjectURL(new Blob([ENCODER_CODE], { type: 'application/javascript' }));
const encoders = [new Worker(encBlobUrl), new Worker(encBlobUrl), new Worker(encBlobUrl)];
let encRoundRobin = 0;

for (const w of encoders) {
  w.onmessage = (e) => {
    self.postMessage({ type: 'frame', ...e.data });
  };
}

async function decodeClip(clipId, url) {
  if (typeof VideoDecoder === 'undefined') {
    throw new Error('WebCodecs VideoDecoder unavailable');
  }

  // Step 1: HEAD for content-length
  const headRes = await fetch(url, { method: 'HEAD', mode: 'cors' });
  const totalLen = parseInt(headRes.headers.get('content-length') || '0', 10);
  if (!totalLen || isNaN(totalLen)) {
    throw new Error('Could not determine MP4 length');
  }

  // Step 2: Range request for last 256 KB to find moov
  const tailSize = Math.min(262144, totalLen);
  const tailStart = totalLen - tailSize;
  const tailRes = await fetch(url, {
    headers: { Range: 'bytes=' + tailStart + '-' + (totalLen - 1) },
    mode: 'cors',
  });
  let moovBytes = new Uint8Array(await tailRes.arrayBuffer());
  let moovBox = locateMoovInBuffer(moovBytes);

  // If moov is at start of file instead of tail, fetch first 256 KB
  if (!moovBox) {
    const headChunkRes = await fetch(url, {
      headers: { Range: 'bytes=0-' + (Math.min(262144, totalLen) - 1) },
      mode: 'cors',
    });
    moovBytes = new Uint8Array(await headChunkRes.arrayBuffer());
    moovBox = locateMoovInBuffer(moovBytes);
  }
  if (!moovBox) {
    throw new Error('moov atom not found');
  }

  const track = parseMoov(moovBytes, moovBox.start, moovBox.end);
  if (!track || track.samples.length === 0) {
    throw new Error('Failed to parse MP4 video track');
  }

  const samples = track.samples;
  const total = samples.length;
  self.postMessage({ type: 'meta', clip: clipId, total });

  let inFlight = 0;
  let decodeIdx = 0;
  let decoderError = null;

  const decoder = new VideoDecoder({
    output: (frame) => {
      const fIdx = decodeIdx++;
      createImageBitmap(frame, {
        resizeWidth: 1440,
        resizeHeight: 810,
        resizeQuality: 'high',
      })
        .then((bitmap) => {
          frame.close();
          inFlight--;
          const enc = encoders[encRoundRobin++ % encoders.length];
          enc.postMessage({ clip: clipId, index: fIdx, total, bitmap }, [bitmap]);
        })
        .catch(() => {
          try { frame.close(); } catch (_) {}
          inFlight--;
        });
    },
    error: (err) => {
      decoderError = err;
    },
  });

  decoder.configure({
    codec: track.codec,
    description: track.description,
    codedWidth: track.codedWidth,
    codedHeight: track.codedHeight,
    optimizeForLatency: false,
  });

  // Stream mdat range covering minOffset .. maxEnd
  let minOff = samples[0].offset;
  let maxEnd = samples[0].offset + samples[0].size;
  for (let i = 1; i < samples.length; i++) {
    if (samples[i].offset < minOff) minOff = samples[i].offset;
    const e = samples[i].offset + samples[i].size;
    if (e > maxEnd) maxEnd = e;
  }

  const bodyRes = await fetch(url, {
    headers: { Range: 'bytes=' + minOff + '-' + (maxEnd - 1) },
    mode: 'cors',
  });
  if (!bodyRes.ok || !bodyRes.body) {
    throw new Error('Failed to stream MP4 mdat');
  }

  const reader = bodyRes.body.getReader();
  const chunks = [];
  let bufferedLen = 0;
  let streamPos = minOff;
  let nextSample = 0;

  function consumeBytes(targetOffset, size) {
    // Discard chunks completely before targetOffset
    while (chunks.length > 0 && streamPos + chunks[0].byteLength <= targetOffset) {
      const c = chunks.shift();
      streamPos += c.byteLength;
      bufferedLen -= c.byteLength;
    }
    const out = new Uint8Array(size);
    let written = 0;
    let curOff = streamPos;
    for (let i = 0; i < chunks.length && written < size; i++) {
      const c = chunks[i];
      const cEnd = curOff + c.byteLength;
      const reqStart = targetOffset + written;
      if (cEnd > reqStart) {
        const localStart = Math.max(0, reqStart - curOff);
        const take = Math.min(c.byteLength - localStart, size - written);
        out.set(c.subarray(localStart, localStart + take), written);
        written += take;
      }
      curOff = cEnd;
    }
    return out;
  }

  while (nextSample < samples.length) {
    if (decoderError) throw decoderError;

    const s = samples[nextSample];
    const neededEnd = s.offset + s.size;
    while (streamPos + bufferedLen < neededEnd) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        chunks.push(value);
        bufferedLen += value.byteLength;
      }
    }

    if (streamPos + bufferedLen < neededEnd) break;

    while (inFlight >= 12 || decoder.decodeQueueSize >= 12) {
      if (decoderError) throw decoderError;
      await new Promise((r) => setTimeout(r, 4));
    }

    const sampleBytes = consumeBytes(s.offset, s.size);
    inFlight++;
    decoder.decode(
      new EncodedVideoChunk({
        type: s.isKey ? 'key' : 'delta',
        timestamp: s.timestamp,
        duration: s.duration,
        data: sampleBytes,
      })
    );
    nextSample++;
  }

  await decoder.flush();
  decoder.close();
  try { await reader.cancel(); } catch (_) {}
  self.postMessage({ type: 'done', clip: clipId });
}

self.onmessage = async (e) => {
  const { clipAUrl, clipBUrl } = e.data;
  try {
    await decodeClip('A', clipAUrl);
    await decodeClip('B', clipBUrl);
    self.postMessage({ type: 'allDone' });
  } catch (err) {
    self.postMessage({ type: 'fallback', reason: String(err) });
  }
};
`;

interface ClipStore {
  total: number;
  blobs: Array<Blob | null>;
}

export class HeroVideoPipeline {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private vw = 0;
  private vh = 0;
  private isMobile = false;

  private clips: Record<'A' | 'B', ClipStore> = {
    A: { total: 310, blobs: [] },
    B: { total: 310, blobs: [] },
  };

  private bitmaps = new Map<number, ImageBitmap>();
  private decoding = new Set<number>();
  private activeDecodes = 0;
  private maxConcurrentDecodes = 10;
  private maxCachedBitmaps = 42;

  private worker: Worker | null = null;
  private workerUrl: string | null = null;
  private disposed = false;
  private fallbackStarted = false;

  private lastDrawnKey = -1;
  private lastDrawnW = -1;
  private lastDrawnH = -1;
  private hasDrawnAny = false;
  private onFirstFrame?: () => void;

  constructor(canvas: HTMLCanvasElement, onFirstFrame?: () => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Could not initialize hero canvas 2D context');
    this.ctx = ctx;
    this.onFirstFrame = onFirstFrame;
  }

  start(): void {
    const canWebCodecs =
      typeof window !== 'undefined' &&
      'VideoDecoder' in window &&
      typeof OffscreenCanvas !== 'undefined' &&
      typeof Worker !== 'undefined';

    if (!canWebCodecs) {
      this.startVideoFallback();
      return;
    }

    try {
      const blob = new Blob([DEMUX_WORKER_CODE], { type: 'application/javascript' });
      this.workerUrl = URL.createObjectURL(blob);
      this.worker = new Worker(this.workerUrl);

      this.worker.onmessage = (e) => {
        if (this.disposed) return;
        const msg = e.data;
        if (msg.type === 'meta') {
          const clip: 'A' | 'B' = msg.clip;
          this.clips[clip].total = msg.total;
          if (this.clips[clip].blobs.length < msg.total) {
            this.clips[clip].blobs.length = msg.total;
          }
        } else if (msg.type === 'frame' && msg.blob) {
          const clip: 'A' | 'B' = msg.clip;
          if (this.clips[clip].total < msg.total) {
            this.clips[clip].total = msg.total;
          }
          this.clips[clip].blobs[msg.index] = msg.blob;
        } else if (msg.type === 'fallback') {
          this.startVideoFallback();
        }
      };

      this.worker.onerror = () => {
        if (!this.disposed) this.startVideoFallback();
      };

      this.worker.postMessage({
        clipAUrl: ASSETS.clipA60,
        clipBUrl: ASSETS.clipB60,
      });
    } catch {
      this.startVideoFallback();
    }
  }

  private async startVideoFallback(): Promise<void> {
    if (this.fallbackStarted || this.disposed) return;
    this.fallbackStarted = true;

    const captureClip = async (clip: 'A' | 'B', url: string, expectedFrames: number) => {
      if (this.disposed) return;
      this.clips[clip].total = expectedFrames;
      this.clips[clip].blobs = new Array(expectedFrames).fill(null);

      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.src = url;

      await new Promise<void>((resolve, reject) => {
        const onLoaded = () => {
          cleanup();
          resolve();
        };
        const onErr = () => {
          cleanup();
          reject(new Error('Video fallback load error'));
        };
        const cleanup = () => {
          video.removeEventListener('loadedmetadata', onLoaded);
          video.removeEventListener('error', onErr);
        };
        video.addEventListener('loadedmetadata', onLoaded);
        video.addEventListener('error', onErr);
        video.load();
      });

      const dur = video.duration || expectedFrames / 25;
      const c = document.createElement('canvas');
      c.width = 1280;
      c.height = 720;
      const cctx = c.getContext('2d');
      if (!cctx) return;

      const captureAt = async (idx: number) => {
        if (this.disposed || this.clips[clip].blobs[idx]) return;
        cctx.drawImage(video, 0, 0, c.width, c.height);
        const blob = await new Promise<Blob | null>((res) =>
          c.toBlob((b) => res(b), 'image/jpeg', 0.82)
        );
        if (blob && !this.disposed) {
          this.clips[clip].blobs[idx] = blob;
        }
      };

      // Fast RVFC pass at 2x
      if ('requestVideoFrameCallback' in video) {
        video.playbackRate = 2.0;
        await new Promise<void>((resolve) => {
          let finished = false;
          const finish = () => {
            if (finished) return;
            finished = true;
            resolve();
          };
          video.addEventListener('ended', finish, { once: true });
          const onFrame = (_now: number, meta: { mediaTime: number }) => {
            if (this.disposed || finished) return;
            const idx = clamp(
              Math.round((meta.mediaTime / dur) * (expectedFrames - 1)),
              0,
              expectedFrames - 1
            );
            void captureAt(idx);
            if (!video.ended) {
              (video as HTMLVideoElement & {
                requestVideoFrameCallback: (cb: typeof onFrame) => void;
              }).requestVideoFrameCallback(onFrame);
            }
          };
          (video as HTMLVideoElement & {
            requestVideoFrameCallback: (cb: typeof onFrame) => void;
          }).requestVideoFrameCallback(onFrame);
          video.play().catch(finish);
          setTimeout(finish, 9000);
        });
      }

      // Fill key gaps via seeking (sampled cleanly)
      video.pause();
      for (let i = 0; i < expectedFrames; i += 2) {
        if (this.disposed) break;
        if (this.clips[clip].blobs[i]) continue;
        video.currentTime = (i / Math.max(1, expectedFrames - 1)) * dur;
        await new Promise<void>((res) => {
          const done = () => res();
          video.addEventListener('seeked', done, { once: true });
          setTimeout(done, 120);
        });
        await captureAt(i);
      }

      video.src = '';
    };

    try {
      await captureClip('A', ASSETS.clipA25, 130);
      await captureClip('B', ASSETS.clipB25, 130);
    } catch {
      // Poster K1 remains cleanly visible under canvas
    }
  }

  resize(vw: number, vh: number, isMobile: boolean): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(vw * dpr);
    const ph = Math.round(vh * dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph || this.isMobile !== isMobile) {
      this.vw = vw;
      this.vh = vh;
      this.isMobile = isMobile;
      this.canvas.width = pw;
      this.canvas.height = ph;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.lastDrawnKey = -1;
    }
  }

  private progressToGlobalIndex(p: number): number {
    const clamped = clamp(p, 0, 1);
    const totalA = this.clips.A.total;
    const totalB = this.clips.B.total;
    if (clamped <= HERO_SPLIT) {
      const u = clamped / HERO_SPLIT;
      return Math.round(u * Math.max(0, totalA - 1));
    }
    const u = (clamped - HERO_SPLIT) / (1 - HERO_SPLIT);
    return totalA + Math.round(u * Math.max(0, totalB - 1));
  }

  private getBlobAtGlobal(gIdx: number): Blob | null {
    const totalA = this.clips.A.total;
    if (gIdx < totalA) {
      return this.clips.A.blobs[gIdx] || null;
    }
    return this.clips.B.blobs[gIdx - totalA] || null;
  }

  private scheduleDecodes(curIdx: number, targetIdx: number): void {
    const maxIdx = this.clips.A.total + this.clips.B.total - 1;
    const dir = targetIdx >= curIdx ? 1 : -1;
    const wanted: number[] = [curIdx];

    for (let step = 1; step <= 28; step++) {
      const idx = curIdx + dir * step;
      if (idx >= 0 && idx <= maxIdx) wanted.push(idx);
    }
    for (let back = 1; back <= 2; back++) {
      const idx = curIdx - dir * back;
      if (idx >= 0 && idx <= maxIdx) wanted.push(idx);
    }

    for (const idx of wanted) {
      if (this.activeDecodes >= this.maxConcurrentDecodes) break;
      if (this.bitmaps.has(idx) || this.decoding.has(idx)) continue;
      const blob = this.getBlobAtGlobal(idx);
      if (!blob) continue;

      this.decoding.add(idx);
      this.activeDecodes++;
      createImageBitmap(blob)
        .then((bmp) => {
          this.decoding.delete(idx);
          this.activeDecodes--;
          if (this.disposed) {
            bmp.close();
            return;
          }
          this.bitmaps.set(idx, bmp);
          this.evictFarBitmaps(curIdx);
        })
        .catch(() => {
          this.decoding.delete(idx);
          this.activeDecodes--;
        });
    }
  }

  private evictFarBitmaps(centerIdx: number): void {
    if (this.bitmaps.size <= this.maxCachedBitmaps) return;
    const keys = Array.from(this.bitmaps.keys());
    keys.sort((a, b) => Math.abs(b - centerIdx) - Math.abs(a - centerIdx));
    while (this.bitmaps.size > this.maxCachedBitmaps && keys.length > 0) {
      const far = keys.shift()!;
      const bmp = this.bitmaps.get(far);
      if (bmp) {
        bmp.close();
        this.bitmaps.delete(far);
      }
    }
  }

  private findClosestReadyBitmap(wantedIdx: number): { key: number; bmp: ImageBitmap } | null {
    const exact = this.bitmaps.get(wantedIdx);
    if (exact) return { key: wantedIdx, bmp: exact };

    // Restrict search to same clip if possible to avoid cross-cut glitches
    const totalA = this.clips.A.total;
    const inA = wantedIdx < totalA;
    let bestKey = -1;
    let bestDist = Infinity;

    for (const key of this.bitmaps.keys()) {
      const keyInA = key < totalA;
      if (keyInA !== inA) continue;
      const d = Math.abs(key - wantedIdx);
      if (d < bestDist) {
        bestDist = d;
        bestKey = key;
      }
    }

    if (bestKey === -1) {
      for (const key of this.bitmaps.keys()) {
        const d = Math.abs(key - wantedIdx);
        if (d < bestDist) {
          bestDist = d;
          bestKey = key;
        }
      }
    }

    if (bestKey !== -1) {
      const bmp = this.bitmaps.get(bestKey);
      if (bmp) return { key: bestKey, bmp };
    }
    return null;
  }

  render(heroP: number, heroTarget: number, holdLastFrame: boolean): void {
    const effectiveP = holdLastFrame ? 1 : heroP;
    const effectiveTarget = holdLastFrame ? 1 : heroTarget;

    const curIdx = this.progressToGlobalIndex(effectiveP);
    const targetIdx = this.progressToGlobalIndex(effectiveTarget);

    this.scheduleDecodes(curIdx, targetIdx);

    const found = this.findClosestReadyBitmap(curIdx);
    if (!found) return;

    if (
      found.key === this.lastDrawnKey &&
      this.vw === this.lastDrawnW &&
      this.vh === this.lastDrawnH
    ) {
      return;
    }

    this.lastDrawnKey = found.key;
    this.lastDrawnW = this.vw;
    this.lastDrawnH = this.vh;

    const ctx = this.ctx;
    const rect = getHeroFrameRect(this.vw, this.vh, this.isMobile);

    ctx.fillStyle = COLORS.hero;
    ctx.fillRect(0, 0, this.vw, this.vh);
    ctx.drawImage(found.bmp, rect.x, rect.y, rect.w, rect.h);

    if (this.isMobile) {
      // 90px linear fades into #DED5C4 at the frame's top and bottom edges
      const fadeH = 90;
      const topGrad = ctx.createLinearGradient(0, rect.y, 0, rect.y + fadeH);
      topGrad.addColorStop(0, COLORS.hero);
      topGrad.addColorStop(1, 'rgba(222, 213, 196, 0)');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, rect.y - 2, this.vw, fadeH + 2);

      const botStart = rect.y + rect.h - fadeH;
      const botGrad = ctx.createLinearGradient(0, botStart, 0, rect.y + rect.h);
      botGrad.addColorStop(0, 'rgba(222, 213, 196, 0)');
      botGrad.addColorStop(1, COLORS.hero);
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, botStart, this.vw, fadeH + 2);
    }

    if (!this.hasDrawnAny) {
      this.hasDrawnAny = true;
      this.onFirstFrame?.();
    }
  }

  dispose(): void {
    this.disposed = true;
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    if (this.workerUrl) {
      URL.revokeObjectURL(this.workerUrl);
      this.workerUrl = null;
    }
    for (const bmp of this.bitmaps.values()) {
      bmp.close();
    }
    this.bitmaps.clear();
  }
}
