/**
 * Frame-based chroma analysis using a radix-2 FFT.
 * All processing stays in the browser; no audio is uploaded.
 */
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
export const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export interface KeyAnalysis {
  key: string;
  scale: 'Major' | 'Minor';
  confidence: number;
  alternative: string;
  camelot: string;
  compatible: string[];
}

const CAMELOT_MAJOR = ['8B','3B','10B','5B','12B','7B','2B','9B','4B','11B','6B','1B'];
const CAMELOT_MINOR = ['5A','12A','7A','2A','9A','4A','11A','6A','1A','8A','3A','10A'];

function fft(real: Float64Array, imag: Float64Array) {
  const n = real.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imag[i], imag[j]] = [imag[j], imag[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const angle = -2 * Math.PI / len;
    const wLenR = Math.cos(angle), wLenI = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let wr = 1, wi = 0;
      for (let j = 0; j < len / 2; j++) {
        const uR = real[i + j], uI = imag[i + j];
        const vR = real[i + j + len / 2] * wr - imag[i + j + len / 2] * wi;
        const vI = real[i + j + len / 2] * wi + imag[i + j + len / 2] * wr;
        real[i + j] = uR + vR; imag[i + j] = uI + vI;
        real[i + j + len / 2] = uR - vR; imag[i + j + len / 2] = uI - vI;
        const nextWr = wr * wLenR - wi * wLenI;
        wi = wr * wLenI + wi * wLenR; wr = nextWr;
      }
    }
  }
}

function correlation(a: number[], b: Float64Array) {
  const meanA = a.reduce((sum, value) => sum + value, 0) / 12;
  let meanB = 0;
  for (let i = 0; i < 12; i++) meanB += b[i] / 12;
  let numerator = 0, da = 0, db = 0;
  for (let i = 0; i < 12; i++) {
    const x = a[i] - meanA, y = b[i] - meanB;
    numerator += x * y; da += x * x; db += y * y;
  }
  return da && db ? numerator / Math.sqrt(da * db) : 0;
}

export async function detectKey(buffer: AudioBuffer): Promise<KeyAnalysis> {
  const size = 8192;
  const hop = 4096;
  const channelCount = buffer.numberOfChannels;
  const channels = Array.from({ length: channelCount }, (_, i) => buffer.getChannelData(i));
  const total = buffer.length;
  const frameCount = Math.max(1, Math.floor((total - size) / hop) + 1);
  const stride = Math.max(1, Math.ceil(frameCount / 240));
  const chroma = new Float64Array(12);
  const real = new Float64Array(size), imag = new Float64Array(size);
  const sampleRate = buffer.sampleRate;

  for (let frame = 0; frame < frameCount; frame += stride) {
    const start = Math.min(frame * hop, Math.max(0, total - size));
    real.fill(0); imag.fill(0);
    for (let i = 0; i < size; i++) {
      let sample = 0;
      for (const channel of channels) sample += channel[start + i] || 0;
      sample /= channelCount;
      real[i] = sample * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)));
    }
    fft(real, imag);
    for (let bin = 2; bin < size / 2; bin++) {
      const frequency = (bin * sampleRate) / size;
      if (frequency < 45 || frequency > 5000) continue;
      const midi = 69 + 12 * Math.log2(frequency / 440);
      const nearest = Math.round(midi);
      const cents = Math.abs(midi - nearest) * 100;
      if (cents > 45) continue;
      const note = ((nearest % 12) + 12) % 12;
      const magnitude = Math.hypot(real[bin], imag[bin]);
      const octaveWeight = 1 / (1 + Math.max(0, Math.floor((nearest - 48) / 12)) * 0.12);
      chroma[note] += Math.sqrt(magnitude) * octaveWeight;
    }
  }

  const totalEnergy = chroma.reduce((sum, value) => sum + value, 0);
  if (!totalEnergy) throw new Error('This audio has too little tonal information to estimate a key.');
  for (let i = 0; i < 12; i++) chroma[i] /= totalEnergy;

  const candidates: { key: number; scale: 'Major' | 'Minor'; score: number }[] = [];
  for (let key = 0; key < 12; key++) {
    const major = new Array(12), minor = new Array(12);
    for (let i = 0; i < 12; i++) {
      major[(i + key) % 12] = MAJOR_PROFILE[i];
      minor[(i + key) % 12] = MINOR_PROFILE[i];
    }
    candidates.push({ key, scale: 'Major', score: correlation(major, chroma) });
    candidates.push({ key, scale: 'Minor', score: correlation(minor, chroma) });
  }
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0], second = candidates[1];
  const confidence = Math.max(0, Math.min(99, Math.round((best.score - second.score) * 180 + 50)));
  const camelot = (best.scale === 'Major' ? CAMELOT_MAJOR : CAMELOT_MINOR)[best.key];
  const [number, letter] = [Number(camelot.slice(0, -1)), camelot.slice(-1)];
  const adjacent = (number + 10) % 12 + 1;
  const next = number % 12 + 1;
  const compatible = [`${number}${letter}`, `${adjacent}${letter}`, `${next}${letter}`];
  return {
    key: NOTES[best.key], scale: best.scale, confidence,
    alternative: `${NOTES[second.key]} ${second.scale}`,
    camelot, compatible
  };
}
