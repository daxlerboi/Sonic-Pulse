import { useCallback, useState } from 'react';
import { analyze } from 'web-audio-beat-detector';
import { AnimatePresence, motion } from 'motion/react';
import { Activity, AudioLines, Check, ChevronRight, Download, FileAudio, History, Music2, RefreshCw, Sparkles, X } from 'lucide-react';
import { UploadZone } from './components/UploadZone';
import { WaveformDisplay } from './components/WaveformDisplay';
import { detectKey, type KeyAnalysis } from './lib/audioUtils';

type TrackResult = {
  name: string; size: number; duration: number; bpm: number; halfTime: number; doubleTime: number;
  key: KeyAnalysis; analyzedAt: number; type: string;
};
const HISTORY_KEY = 'sonic-pulse-history-v2';
const noop = () => {};
const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const formatSize = (bytes: number) => bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${(bytes / 1024).toFixed(0)} KB`;
function camelotNeighbors(code: string) {
  const n = Number(code.slice(0, -1)), letter = code.slice(-1);
  return [`${n}${letter}`, `${(n + 10) % 12 + 1}${letter}`, `${n % 12 + 1}${letter}`];
}

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<TrackResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<TrackResult[]>(() => {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]') as TrackResult[]; } catch { return []; }
  });
  const [copied, setCopied] = useState(false);

  const saveHistory = (item: TrackResult) => {
    const next = [item, ...history.filter(track => !(track.name === item.name && track.size === item.size))].slice(0, 20);
    setHistory(next);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch { /* storage can be disabled */ }
  };

  const handleFileSelect = useCallback(async (selected: File) => {
    setError('');
    if (!selected.type.startsWith('audio/') && !/\.(mp3|wav|flac|m4a|aac|ogg|opus)$/i.test(selected.name)) {
      setError('Choose a supported audio file (MP3, WAV, FLAC, M4A, AAC, OGG).'); return;
    }
    if (selected.size > 100 * 1024 * 1024) { setError('This file is over the 100 MB safety limit.'); return; }
    setFile(selected); setResult(null); setBusy(true);
    let context: AudioContext | null = null;
    try {
      const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) throw new Error('Your browser does not support the Web Audio API.');
      context = new AudioContextClass();
      const decoded = await context.decodeAudioData(await selected.arrayBuffer());
      const [rawBpm, key] = await Promise.all([analyze(decoded), detectKey(decoded)]);
      const bpm = Math.round(rawBpm);
      if (!Number.isFinite(bpm) || bpm <= 0) throw new Error('Tempo detection did not return a usable result.');
      const normalized = bpm < 70 ? bpm * 2 : bpm > 180 ? bpm / 2 : bpm;
      const item: TrackResult = {
        name: selected.name, size: selected.size, duration: decoded.duration,
        bpm: Math.round(normalized), halfTime: Math.round(normalized / 2 * 10) / 10,
        doubleTime: Math.round(normalized * 2 * 10) / 10, key, analyzedAt: Date.now(),
        type: selected.type || selected.name.split('.').pop()?.toUpperCase() || 'AUDIO'
      };
      setResult(item); saveHistory(item);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not analyze this audio file.');
    } finally {
      await context?.close().catch(() => undefined);
      setBusy(false);
    }
  }, [history]);

  const exportData = (format: 'json' | 'csv') => {
    if (!result) return;
    const content = format === 'json'
      ? JSON.stringify(result, null, 2)
      : ['file,bpm,half_time,double_time,key,scale,camelot,confidence,duration_seconds',
          [result.name,result.bpm,result.halfTime,result.doubleTime,result.key.key,result.key.scale,result.key.camelot,result.key.confidence,result.duration.toFixed(2)].map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')].join('\n');
    const blob = new Blob([content], { type: format === 'json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `sonic-pulse-analysis.${format}`; a.click();
    URL.revokeObjectURL(url);
  };
  const copyResult = async () => {
    if (!result) return;
    const text = `${result.name}\n${result.bpm} BPM (half: ${result.halfTime}, double: ${result.doubleTime})\n${result.key.key} ${result.key.scale} · Camelot ${result.key.camelot} · Key confidence estimate ${result.key.confidence}%`;
    try { await navigator.clipboard.writeText(text); setCopied(true); window.setTimeout(() => setCopied(false), 1600); }
    catch { setError('Clipboard access is unavailable in this browser.'); }
  };
  const clearCurrent = () => { setFile(null); setResult(null); setError(''); };
  const compatible = result ? camelotNeighbors(result.key.camelot) : [];

  return (
    <div className="min-h-screen bg-[#080a0f] text-white relative overflow-hidden">
      <div className="pointer-events-none fixed inset-0 opacity-50" style={{ background: 'radial-gradient(ellipse at 15% 0%, rgba(8,145,178,.18), transparent 38%), radial-gradient(ellipse at 90% 80%, rgba(124,58,237,.14), transparent 38%)' }} />
      <header className="relative z-10 border-b border-white/[.08] bg-black/20 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-5 md:px-8 h-[76px] flex items-center justify-between">
          <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-300 to-violet-500 flex items-center justify-center text-black"><AudioLines size={22}/></div><div><div className="font-black tracking-tight text-lg">SONIC<span className="text-cyan-300">PULSE</span></div><div className="text-[9px] tracking-[.25em] text-white/35 uppercase">Music intelligence toolkit</div></div></div>
          <div className="hidden sm:flex items-center gap-2 text-xs text-white/45"><span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]"/> LOCAL AUDIO ANALYSIS <span className="text-white/15">/</span> V2</div>
          <a href="https://github.com/daxlerboi/Sonic-Pulse" target="_blank" rel="noreferrer" className="text-xs text-white/50 hover:text-cyan-300 transition">GitHub ↗</a>
        </div>
      </header>
      <main className="relative z-10 max-w-7xl mx-auto px-5 md:px-8 py-10 md:py-14">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-9">
          <div><div className="flex items-center gap-2 text-cyan-300 text-[10px] font-bold tracking-[.28em] uppercase mb-3"><Sparkles size={13}/> Producer toolkit / 01</div><h1 className="text-4xl md:text-6xl font-black tracking-[-.055em] leading-none">Know your track.<br/><span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-violet-400">Own the mix.</span></h1><p className="text-sm text-white/45 mt-4 max-w-xl leading-6">Instant tempo, key and harmonic-mixing analysis. Your audio stays on your device — no account, upload or API key required.</p></div>
          {result && <button onClick={clearCurrent} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 bg-white/[.04] text-xs text-white/70 hover:bg-white/10"><RefreshCw size={14}/> Analyze another</button>}
        </div>
        {error && <div role="alert" className="mb-5 p-4 rounded-xl border border-rose-400/25 bg-rose-400/10 text-sm text-rose-200 flex justify-between gap-3">{error}<button onClick={() => setError('')} aria-label="Dismiss error"><X size={16}/></button></div>}
        {!file ? (
          <div className="grid lg:grid-cols-[1.45fr_.75fr] gap-6">
            <section className="rounded-3xl border border-white/10 bg-white/[.035] p-5 md:p-8"><div className="flex items-center justify-between mb-6"><div className="text-xs font-bold tracking-[.18em] uppercase text-white/65">Start a new analysis</div><span className="text-[10px] text-white/30">MAX 100 MB</span></div><UploadZone onFileSelect={handleFileSelect} isProcessing={busy}/><div className="grid grid-cols-3 gap-3 mt-6">{[['01','Upload'],['02','Analyze'],['03','Mix smarter']].map(([n,t])=><div key={n} className="rounded-xl bg-black/20 border border-white/[.06] p-3"><div className="text-cyan-300 text-xs font-mono mb-1">{n}</div><div className="text-xs text-white/55">{t}</div></div>)}</div></section>
            <section className="rounded-3xl border border-white/10 bg-white/[.035] p-6"><div className="flex items-center gap-2 text-sm font-bold mb-5"><History size={16} className="text-cyan-300"/> Recent analyses</div>
              {history.length ? <div className="space-y-2">{history.slice(0,6).map(track=><div key={track.name+track.analyzedAt} className="w-full text-left p-3 rounded-xl bg-black/20 border border-white/[.05]"><div className="text-xs truncate text-white/80">{track.name}</div><div className="text-[10px] text-white/35 mt-1">{track.bpm} BPM · {track.key.key} {track.key.scale} · {new Date(track.analyzedAt).toLocaleDateString()}</div></div>)}</div> : <div className="text-xs text-white/35 leading-6 py-8 text-center">Your analyzed tracks will appear here.<br/>Only track metadata is saved.</div>}
              {history.length>0 && <button onClick={()=>{setHistory([]);localStorage.removeItem(HISTORY_KEY)}} className="mt-4 text-[10px] text-white/35 hover:text-rose-300">Clear history</button>}
            </section>
          </div>
        ) : (
          <AnimatePresence mode="wait"><motion.div key={file.name+file.size} initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} className="space-y-6">
            <div className="grid lg:grid-cols-[1.25fr_.75fr] gap-6">
              <section className="rounded-3xl border border-white/10 bg-white/[.035] p-5 md:p-7"><div className="flex items-start justify-between gap-3 mb-6"><div className="min-w-0"><div className="text-[10px] uppercase tracking-[.2em] text-white/35 mb-2">Now analyzing</div><h2 className="font-semibold text-lg truncate">{file.name}</h2><div className="text-xs text-white/35 mt-1">{formatSize(file.size)} · {result ? formatTime(result.duration) : busy ? 'Analyzing audio…' : 'Audio loaded'} · {result?.type || 'AUDIO'}</div></div><div className="p-3 rounded-xl bg-cyan-300/10 text-cyan-300"><FileAudio size={20}/></div></div><WaveformDisplay file={file} onReady={noop}/><div className="mt-5 flex flex-wrap gap-2 text-[10px] text-white/35"><span className="px-2.5 py-1.5 rounded-lg bg-white/[.04]">LOCAL PROCESSING</span><span className="px-2.5 py-1.5 rounded-lg bg-white/[.04]">NO CLOUD UPLOAD</span><span className="px-2.5 py-1.5 rounded-lg bg-white/[.04]">METADATA ONLY HISTORY</span></div></section>
              <section className="grid grid-cols-2 gap-3">
                <div className="col-span-2 rounded-3xl border border-cyan-300/20 bg-gradient-to-br from-cyan-300/[.12] to-white/[.025] p-6"><div className="text-[10px] uppercase tracking-[.2em] text-cyan-200/60 mb-3 flex items-center gap-2"><Activity size={13}/> Detected tempo</div><div className="flex items-end gap-2"><div className="text-7xl md:text-8xl font-black tracking-[-.07em]">{result?.bpm ?? (busy?'…':'—')}</div><div className="text-sm text-cyan-200/60 mb-3">BPM</div></div><div className="flex gap-2 mt-4"><span className="rounded-lg bg-black/25 px-3 py-2 text-xs text-white/65">½ time <b className="text-white ml-1">{result?.halfTime ?? '—'}</b></span><span className="rounded-lg bg-black/25 px-3 py-2 text-xs text-white/65">Double <b className="text-white ml-1">{result?.doubleTime ?? '—'}</b></span></div></div>
                <div className="rounded-3xl border border-violet-300/20 bg-violet-300/[.07] p-5"><div className="text-[10px] uppercase tracking-[.18em] text-violet-200/60 mb-3">Musical key</div><div className="text-4xl font-black">{result?.key.key || '—'}</div><div className="text-xs text-violet-200/70 mt-1">{result?.key.scale || 'Waiting'}</div><div className="text-[10px] text-white/35 mt-4">Alternative: {result?.key.alternative || '—'}</div></div>
                <div className="rounded-3xl border border-white/10 bg-white/[.035] p-5"><div className="text-[10px] uppercase tracking-[.18em] text-white/35 mb-3">Camelot</div><div className="text-4xl font-black text-cyan-200">{result?.key.camelot || '—'}</div><div className="text-[10px] text-white/35 mt-2">Harmonic wheel code</div><div className="text-[10px] text-white/35 mt-2">Key confidence: {result?.key.confidence ?? '—'}%</div></div>
              </section>
            </div>
            <div className="grid md:grid-cols-2 gap-6">
              <section className="rounded-3xl border border-white/10 bg-white/[.035] p-6"><div className="flex items-center gap-2 text-sm font-bold mb-4"><Music2 size={16} className="text-cyan-300"/> Harmonic mixing suggestions</div><p className="text-xs text-white/40 mb-5">Try the same Camelot code, or move one step clockwise/counter-clockwise with the same letter.</p><div className="flex gap-3">{compatible.map((code,i)=><div key={code} className={`flex-1 rounded-2xl p-4 text-center border ${i===0?'border-cyan-300/30 bg-cyan-300/10':'border-white/10 bg-black/20'}`}><div className="text-2xl font-black">{code}</div><div className="text-[9px] uppercase tracking-widest text-white/35 mt-1">{i===0?'Current':'Compatible'}</div></div>)}</div><div className="mt-4 text-[10px] text-white/30">Relative major/minor and energy-shift transitions can also work musically; audition before mixing.</div></section>
              <section className="rounded-3xl border border-white/10 bg-white/[.035] p-6"><div className="flex items-center gap-2 text-sm font-bold mb-4"><Download size={16} className="text-cyan-300"/> Export analysis</div><p className="text-xs text-white/40 mb-5">Save the detected metadata for your DJ library, set preparation or track notes.</p><div className="grid grid-cols-3 gap-2"><button onClick={()=>exportData('json')} className="rounded-xl bg-white/[.06] hover:bg-white/10 border border-white/10 p-3 text-xs" disabled={!result}>JSON</button><button onClick={()=>exportData('csv')} className="rounded-xl bg-white/[.06] hover:bg-white/10 border border-white/10 p-3 text-xs" disabled={!result}>CSV</button><button onClick={copyResult} disabled={!result} className="rounded-xl bg-cyan-300 text-black hover:bg-cyan-200 p-3 text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-40">{copied?<Check size={13}/>:<ChevronRight size={13}/>} {copied?'Copied':'Copy'}</button></div></section>
            </div>
          </motion.div></AnimatePresence>
        )}
        <div className="mt-10 flex flex-col sm:flex-row justify-between gap-2 text-[10px] text-white/25"><span>SONIC PULSE V2 · BUILT FOR PRODUCERS & DJs</span><span>Key confidence is a relative signal, not a laboratory accuracy guarantee.</span></div>
      </main>
    </div>
  );
}
