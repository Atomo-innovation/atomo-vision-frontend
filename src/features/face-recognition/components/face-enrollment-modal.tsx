import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, ScanFace, X } from 'lucide-react';

import { enrollFace } from '../api/get-face-events';

type Props = { onClose: () => void; onComplete: () => void };

const DURATION_MS = 12000;
const CAPTURE_MS = 350;

const steps = [
  'Look straight at the camera',
  'Slowly turn your face to the left',
  'Slowly turn your face to the right',
  'Look slightly up',
  'Look slightly down',
  'Return to the front',
];

export const FaceEnrollmentModal = ({ onClose, onComplete }: Props) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const captureRef = useRef<number | null>(null);

  const [name, setName] = useState('');
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(12);
  const [status, setStatus] = useState('Camera is ready');
  const [error, setError] = useState('');
  const [frames, setFrames] = useState<string[]>([]);

  useEffect(() => {
    let mounted = true;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      .then((stream) => {
        if (!mounted) { stream.getTracks().forEach((track) => track.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => { if (mounted) setError('Camera permission is required for face training.'); });

    return () => {
      mounted = false;
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (captureRef.current) window.clearInterval(captureRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const captureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;
    const width = 480;
    const height = Math.round((video.videoHeight / video.videoWidth) * width) || 360;
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.58);
    setFrames((current) => [...current, dataUrl.split(',')[1]]);
  };

  const start = () => {
    if (!name.trim()) { setError('Enter the person name first.'); return; }
    setError('');
    setFrames([]);
    setRunning(true);
    setRemaining(12);
    setStatus(steps[0]);
    captureFrame();
    captureRef.current = window.setInterval(captureFrame, CAPTURE_MS);

    const startedAt = Date.now();
    timerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const secondsLeft = Math.max(0, Math.ceil((DURATION_MS - elapsed) / 1000));
      setRemaining(secondsLeft);
      const progress = Math.min(steps.length - 1, Math.floor((elapsed / DURATION_MS) * steps.length));
      setStatus(steps[progress]);

      if (elapsed >= DURATION_MS) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        if (captureRef.current) window.clearInterval(captureRef.current);
        captureFrame();
        setRunning(false);
        setStatus('Frames captured. Building your face profile…');
      }
    }, 200);
  };

  useEffect(() => {
    if (running || frames.length < 3 || status !== 'Frames captured. Building your face profile…') return;
    let cancelled = false;
    enrollFace(name.trim(), frames)
      .then((result) => {
        if (cancelled) return;
        setStatus('Training complete: ' + result.stored_templates + ' face views saved.');
        window.setTimeout(() => { if (!cancelled) onComplete(); }, 900);
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setError(reason instanceof Error ? reason.message : 'Face training failed.');
        setStatus('Training failed');
      });
    return () => { cancelled = true; };
  }, [frames, name, onComplete, running, status]);

  const progress = ((12 - remaining) / 12) * 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-[#111724]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/10"><ScanFace className="size-5" /></div>
            <div><h2 className="font-bold">Train face profile</h2><p className="text-xs text-slate-500">12-second multi-angle enrollment</p></div>
          </div>
          <button type="button" onClick={onClose} disabled={running} className="rounded-lg p-2 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-white/10"><X className="size-4" /></button>
        </div>

        <div className="space-y-4 p-5">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Person name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} disabled={running} placeholder="e.g. Mitesh" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1b55f5] dark:border-white/10 dark:bg-[#0c121e]" />
          </label>

          <div className="relative overflow-hidden rounded-2xl bg-black">
            <video ref={videoRef} autoPlay muted playsInline className="aspect-video w-full object-cover" />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center"><div className="h-64 w-48 rounded-[45%] border-2 border-white/80 shadow-[0_0_0_999px_rgba(0,0,0,0.22)]" /></div>
            {running ? <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-black/60 px-3 py-2 text-center text-sm font-semibold text-white backdrop-blur">{status} · {remaining}s</div> : null}
          </div>

          <canvas ref={canvasRef} className="hidden" />
          {running ? <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full rounded-full bg-[#1b55f5] transition-all" style={{ width: progress + '%' }} /></div> : null}

          {error ? <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div> : null}
          {!running && status.includes('complete') ? <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700"><CheckCircle2 className="size-4" />{status}</div> : null}

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs leading-5 text-slate-500">Keep your face visible. The system rejects poor frames and keeps diverse views only.</p>
            <button type="button" onClick={start} disabled={running || !name.trim() || Boolean(error && !streamRef.current)} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#1b55f5] px-4 py-2.5 text-xs font-semibold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50">
              {running ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
              {running ? 'Training…' : 'Start training'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
