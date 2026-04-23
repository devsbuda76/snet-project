import { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, Square, Trash2, Send, Pause, Play } from 'lucide-react';

interface VoiceNoteRecorderProps {
  onSend: (blob: Blob, durationSec: number) => void;
  disabled?: boolean;
}

export const VoiceNoteRecorder = ({ onSend, disabled }: VoiceNoteRecorderProps) => {
  const [recording, setRecording] = useState(false);
  const [recorded, setRecorded] = useState<Blob | null>(null);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playProgress, setPlayProgress] = useState(0);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval>>();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string>('');

  // Cleanup audio URL on unmount
  useEffect(() => {
    return () => {
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm;codecs=opus' });
        setRecorded(blob);
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = URL.createObjectURL(blob);
      };
      mediaRef.current = recorder;
      recorder.start();
      setRecording(true);
      setDuration(0);
      setRecorded(null);
      timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);
    } catch {
      // Microphone permission denied or not available
    }
  }, []);

  const stopRecording = useCallback(() => {
    mediaRef.current?.stop();
    setRecording(false);
    clearInterval(timerRef.current);
  }, []);

  const discardRecording = useCallback(() => {
    setRecorded(null);
    setDuration(0);
    setPlaying(false);
    setPlayProgress(0);
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    if (audioUrlRef.current) { URL.revokeObjectURL(audioUrlRef.current); audioUrlRef.current = ''; }
  }, []);

  const togglePlayback = useCallback(() => {
    if (!audioUrlRef.current) return;
    if (playing) {
      audioRef.current?.pause();
      setPlaying(false);
    } else {
      const audio = new Audio(audioUrlRef.current);
      audioRef.current = audio;
      audio.ontimeupdate = () => setPlayProgress(audio.currentTime / (audio.duration || 1));
      audio.onended = () => { setPlaying(false); setPlayProgress(0); };
      audio.play();
      setPlaying(true);
    }
  }, [playing]);

  const handleSend = useCallback(() => {
    if (recorded) {
      onSend(recorded, duration);
      discardRecording();
    }
  }, [recorded, duration, onSend, discardRecording]);

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  // Not recording, no recording — show mic button
  if (!recording && !recorded) {
    return (
      <button
        onClick={startRecording}
        disabled={disabled}
        className="p-2 rounded-lg hover:bg-muted/70 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
        title="Voice note"
      >
        <Mic size={20} />
      </button>
    );
  }

  // Recording in progress
  if (recording) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 bg-red-500/10 border border-red-500/20 rounded-xl animate-in fade-in duration-200">
        <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
        <span className="text-sm font-mono text-red-600 dark:text-red-400 min-w-[40px]">{formatTime(duration)}</span>
        <button
          onClick={stopRecording}
          className="p-1.5 rounded-lg bg-red-500 text-white hover:bg-red-600 transition-colors"
          title="Stop"
        >
          <Square size={14} />
        </button>
      </div>
    );
  }

  // Recorded — preview + send/discard
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-muted/50 border border-border/50 rounded-xl animate-in fade-in duration-200">
      <button
        onClick={togglePlayback}
        className="p-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
        title={playing ? 'Pause' : 'Play'}
      >
        {playing ? <Pause size={14} /> : <Play size={14} />}
      </button>

      {/* Waveform bar */}
      <div className="flex-1 h-6 flex items-center gap-[2px] min-w-[80px]">
        {Array.from({ length: 24 }).map((_, i) => {
          const height = 4 + Math.random() * 16; // static visual bars
          const filled = i / 24 <= playProgress;
          return (
            <div
              key={i}
              className={`w-[3px] rounded-full transition-colors ${filled ? 'bg-primary' : 'bg-muted-foreground/20'}`}
              style={{ height: `${height}px` }}
            />
          );
        })}
      </div>

      <span className="text-xs font-mono text-muted-foreground min-w-[32px]">{formatTime(duration)}</span>

      <button onClick={discardRecording} className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Discard">
        <Trash2 size={14} />
      </button>
      <button onClick={handleSend} className="p-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors" title="Send voice note">
        <Send size={14} />
      </button>
    </div>
  );
};

// Playback component for received voice notes
interface VoiceNotePlayerProps {
  url: string;
  duration: number;
  isOwn?: boolean;
}

export const VoiceNotePlayer = ({ url, duration, isOwn }: VoiceNotePlayerProps) => {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;

  const toggle = () => {
    if (playing) {
      audioRef.current?.pause();
      setPlaying(false);
    } else {
      if (!audioRef.current) {
        audioRef.current = new Audio(url);
        audioRef.current.ontimeupdate = () => setProgress((audioRef.current?.currentTime ?? 0) / (audioRef.current?.duration || 1));
        audioRef.current.onended = () => { setPlaying(false); setProgress(0); audioRef.current = null; };
      }
      audioRef.current.play();
      setPlaying(true);
    }
  };

  useEffect(() => {
    return () => { audioRef.current?.pause(); audioRef.current = null; };
  }, []);

  return (
    <div className="flex items-center gap-2 min-w-[160px]">
      <button onClick={toggle} className={`p-1.5 rounded-full ${isOwn ? 'bg-white/20 hover:bg-white/30' : 'bg-black/10 hover:bg-black/15'} transition-colors`}>
        {playing ? <Pause size={14} /> : <Play size={14} />}
      </button>

      <div className="flex-1 h-5 flex items-center gap-[2px]">
        {Array.from({ length: 20 }).map((_, i) => {
          const height = 3 + Math.random() * 12;
          const filled = i / 20 <= progress;
          return (
            <div
              key={i}
              className={`w-[2.5px] rounded-full transition-colors ${
                filled
                  ? (isOwn ? 'bg-white/80' : 'bg-amber-900/60')
                  : (isOwn ? 'bg-white/25' : 'bg-amber-900/20')
              }`}
              style={{ height: `${height}px` }}
            />
          );
        })}
      </div>

      <span className={`text-[10px] font-mono ${isOwn ? 'text-white/60' : 'text-amber-950/50'}`}>
        {formatTime(duration)}
      </span>
    </div>
  );
};
