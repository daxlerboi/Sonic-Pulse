import { useEffect, useRef, useState } from 'react';
import WaveSurfer from 'wavesurfer.js';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface Props { file: File | null; onReady: () => void; }
const time = (seconds:number) => `${Math.floor(seconds/60)}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;
export function WaveformDisplay({file,onReady}:Props) {
  const container = useRef<HTMLDivElement>(null);
  const player = useRef<WaveSurfer|null>(null);
  const [playing,setPlaying] = useState(false), [muted,setMuted] = useState(false), [speed,setSpeed] = useState(1);
  const [position,setPosition] = useState(0), [duration,setDuration] = useState(0);
  useEffect(()=>{
    if(!container.current || !file) return;
    const url=URL.createObjectURL(file);
    const ws=WaveSurfer.create({container:container.current,waveColor:'rgba(148,163,184,.35)',progressColor:'#67e8f9',cursorColor:'#fff',barWidth:2,barGap:2,barRadius:3,height:100,normalize:true});
    player.current=ws;
    ws.load(url);
    ws.on('ready',()=>{setDuration(ws.getDuration());onReady();});
    ws.on('timeupdate',v=>setPosition(v));
    ws.on('play',()=>setPlaying(true));
    ws.on('pause',()=>setPlaying(false));
    ws.on('finish',()=>setPlaying(false));
    return ()=>{ws.destroy();if(player.current===ws)player.current=null;URL.revokeObjectURL(url);};
  },[file,onReady]);
  const toggleMute=()=>{const next=!muted;setMuted(next);player.current?.setMuted(next);};
  const changeSpeed=(value:number)=>{setSpeed(value);player.current?.setPlaybackRate(value);};
  return <div className="rounded-2xl bg-black/20 border border-white/[.06] p-4 md:p-5">
    <div className="flex justify-between text-[10px] font-mono text-white/40 mb-3"><span>WAVEFORM / AUDIO PLAYER</span><span>{time(position)} / {time(duration)}</span></div>
    <div ref={container} className="w-full cursor-crosshair" aria-label="Audio waveform"/>
    <div className="flex items-center justify-between mt-4 gap-3">
      <div className="flex items-center gap-2">
        <button onClick={toggleMute} aria-label={muted?'Unmute':'Mute'} className="p-2 text-white/55 hover:text-white">{muted?<VolumeX size={17}/>:<Volume2 size={17}/>}</button>
        <button onClick={()=>{player.current?.stop();player.current?.play();}} aria-label="Restart track" className="p-2 text-white/55 hover:text-white"><RotateCcw size={16}/></button>
        <button onClick={()=>player.current?.playPause()} aria-label={playing?'Pause':'Play'} className="w-10 h-10 rounded-full bg-cyan-300 text-slate-950 flex items-center justify-center hover:bg-cyan-200">{playing?<Pause size={17}/>:<Play size={17} className="ml-0.5"/>}</button>
      </div>
      <label className="flex items-center gap-2 text-[10px] text-white/40">SPEED <select value={speed} onChange={e=>changeSpeed(Number(e.target.value))} className="bg-white/10 border border-white/10 rounded-lg px-2 py-2 text-white"><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option></select></label>
    </div>
  </div>;
}
