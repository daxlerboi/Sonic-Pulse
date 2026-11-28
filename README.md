# Sonic Pulse V2

A browser-based music analysis toolkit for producers and DJs. Detect tempo, estimate musical key, explore Camelot-compatible transitions, preview waveforms, and export track metadata.

**Live processing:** audio is decoded and analyzed in your browser. No audio upload, account, API key, or paid service is required.

## Features
- Drag-and-drop audio upload (MP3, WAV, FLAC, M4A, AAC, OGG, OPUS; browser codec support varies)
- BPM detection with half-time and double-time interpretations
- Frame-based FFT/chroma key estimation using Krumhansl-Schmuckler profiles
- Relative key alternative, heuristic confidence indicator, and Camelot code
- Harmonic mixing suggestions using adjacent Camelot positions
- Waveform playback, seek, mute, restart, and playback speed
- Local metadata history (last 20 analyses; audio files are never stored)
- JSON/CSV export and clipboard summary
- Responsive dark interface with file-size guard and useful error states

## Stack
React 19, TypeScript, Vite, Tailwind CSS 4, Web Audio API, WaveSurfer.js, web-audio-beat-detector.

## Run locally
```bash
npm install
npm run dev
```
Open the URL printed by Vite (configured for port 3000).

## Checks
```bash
npm run lint
npm run build
```

## Analysis notes
The key estimator analyzes up to 240 evenly distributed overlapping audio frames with a Hann window and radix-2 FFT, accumulates pitch-class energy, and correlates the chroma profile against major/minor key profiles. The displayed confidence is a heuristic separation between the top two profile matches; it is not a calibrated probability and should be treated as a guide, especially for atonal, percussive, modal, or heavily layered material.

Tempo is supplied by `web-audio-beat-detector`. Sonic Pulse presents a normalized club-tempo interpretation and exposes half/double-time values so you can choose the musically appropriate pulse by ear.

## Browser support
A modern browser with Web Audio API support is required. Actual decodable formats depend on the browser and device. Large files can take time and memory to decode; uploads over 100 MB are rejected.

## Privacy
Audio is processed locally in the page. Local storage contains analysis metadata only (not the original audio).
