import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { FileAudio, UploadCloud } from 'lucide-react';
import { motion } from 'motion/react';

interface UploadZoneProps { onFileSelect: (file: File) => void; isProcessing: boolean; }
export function UploadZone({ onFileSelect, isProcessing }: UploadZoneProps) {
  const onDrop = useCallback((files: File[]) => { if (files[0]) onFileSelect(files[0]); }, [onFileSelect]);
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop, accept: { 'audio/*': ['.mp3','.wav','.flac','.m4a','.aac','.ogg','.opus'] },
    multiple: false, disabled: isProcessing, noClick: true, noKeyboard: true
  } as any);
  return <div {...getRootProps()} className={`relative rounded-2xl border border-dashed p-8 md:p-12 text-center transition-all ${isDragActive?'border-cyan-300 bg-cyan-300/10':'border-white/15 bg-black/20 hover:border-cyan-300/50'} ${isProcessing?'opacity-60':''}`}>
    <input {...getInputProps()} aria-label="Choose audio file"/>
    <motion.div animate={{y:isDragActive?-4:0}} className="mx-auto w-16 h-16 rounded-2xl bg-cyan-300/10 text-cyan-300 flex items-center justify-center mb-5"><UploadCloud size={30}/></motion.div>
    <h3 className="text-xl font-semibold mb-2">{isProcessing?'Analyzing audio…':isDragActive?'Drop your track here':'Drop a track to get started'}</h3>
    <p className="text-xs text-white/40 mb-6">or choose a file from your device · MP3, WAV, FLAC, M4A, AAC, OGG</p>
    <button type="button" disabled={isProcessing} onClick={open} className="inline-flex items-center gap-2 rounded-xl bg-cyan-300 text-slate-950 px-5 py-3 text-xs font-bold hover:bg-cyan-200 disabled:opacity-50"><FileAudio size={15}/> Choose audio file</button>
    <p className="text-[10px] text-white/25 mt-5">Files are analyzed locally in your browser · 100 MB maximum</p>
  </div>;
}
