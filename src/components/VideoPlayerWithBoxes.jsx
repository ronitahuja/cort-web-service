import { useRef, useEffect, useState, useCallback } from "react";
import {
  Play, Pause, Volume2, VolumeX,
  Maximize2, Minimize2, SkipBack, SkipForward, PictureInPicture
} from "lucide-react";

export default function VideoPlayerWithBoxes({
  s3Url,
  boxes = [],
  fps = 30,
  startTime = 0,
  endTime = null,
  frameWidth = null,   
  frameHeight = null,
  onLeavePiP = null,
}) {
  const videoRef      = useRef(null);
  const canvasRef     = useRef(null);
  const containerRef  = useRef(null);

  const [isPlaying,     setIsPlaying]     = useState(false);
  const [currentTime,   setCurrentTime]   = useState(0);
  const [duration,      setDuration]      = useState(0);
  const [volume,        setVolume]        = useState(1);
  const [isMuted,       setIsMuted]       = useState(false);
  const [isFullscreen,  setIsFullscreen]  = useState(false);
  const [showControls,  setShowControls]  = useState(true);
  const [showSettings,  setShowSettings]  = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isBuffering,   setIsBuffering]   = useState(false);
  const [hoveredTime,   setHoveredTime]   = useState(null);
  const controlsTimeout = useRef(null);

  // ── VIDEO EVENTS ─────────────────────────────────────────────
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onMeta = () => { setDuration(v.duration); setIsBuffering(false); };
    const onTime = () => setCurrentTime(v.currentTime);
    const onWait = () => setIsBuffering(true);
    const onCan  = () => setIsBuffering(false);
    const onFs   = () => setIsFullscreen(!!document.fullscreenElement);
    const onLeavePip = () => { if (onLeavePiP) onLeavePiP(); };
    v.addEventListener("loadedmetadata", onMeta);
    v.addEventListener("timeupdate",     onTime);
    v.addEventListener("waiting",        onWait);
    v.addEventListener("canplay",        onCan);
    v.addEventListener("playing",        onCan);
    v.addEventListener("leavepictureinpicture", onLeavePip);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      v.removeEventListener("loadedmetadata", onMeta);
      v.removeEventListener("timeupdate",     onTime);
      v.removeEventListener("waiting",        onWait);
      v.removeEventListener("canplay",        onCan);
      v.removeEventListener("playing",        onCan);
      v.removeEventListener("leavepictureinpicture", onLeavePip);
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, [onLeavePiP]);

  // ── BOUNDING BOXES ───────────────────────────────────────────
  useEffect(() => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    
    const normalizedBoxes = Array.isArray(boxes) ? boxes.flat(Infinity) : [];
    if (!video || !canvas || normalizedBoxes.length === 0) return;

    const ctx = canvas.getContext("2d");
    let animId;

    const loop = () => {
      if (!video.videoWidth || !video.videoHeight) {
        animId = requestAnimationFrame(loop);
        return;
      }

      const rect = video.getBoundingClientRect();
      const dW = rect.width;
      const dH = rect.height;

      if (dW === 0 || dH === 0) {
        animId = requestAnimationFrame(loop);
        return;
      }

      // Sync canvas resolution to the displayed CSS size
      if (canvas.width !== dW || canvas.height !== dH) {
        canvas.width = dW;
        canvas.height = dH;
      }

      ctx.clearRect(0, 0, dW, dH);

      // --- LETTERBOX CALCULATION ---
      const videoRatio = video.videoWidth / video.videoHeight;
      const elementRatio = dW / dH;

      let actualVideoW, actualVideoH, offsetX, offsetY;

      if (elementRatio > videoRatio) {
        // Black bars on left/right
        actualVideoH = dH;
        actualVideoW = actualVideoH * videoRatio;
        offsetX = (dW - actualVideoW) / 2;
        offsetY = 0;
      } else {
        // Black bars on top/bottom
        actualVideoW = dW;
        actualVideoH = actualVideoW / videoRatio;
        offsetX = 0;
        offsetY = (dH - actualVideoH) / 2;
      }

      const browserW = video.videoWidth;
      const browserH = video.videoHeight;

      // Handle Rotation (OpenCV raw orientation vs Browser rendered orientation)
      const isRotated = frameWidth && frameHeight &&
        Math.abs(browserW - frameHeight) < 5 &&
        Math.abs(browserH - frameWidth) < 5;

      const coordSpaceW = isRotated ? frameHeight : (frameWidth || browserW);
      const coordSpaceH = isRotated ? frameWidth : (frameHeight || browserH);

      // Scaling factors relative to the ACTUAL video content area
      const sx = actualVideoW / coordSpaceW;
      const sy = actualVideoH / coordSpaceH;

      const t = video.currentTime;
      const currentFrame = Math.round(t * fps);

      normalizedBoxes.forEach((box) => {
        if (!box || typeof box !== "object") return;
        const { frame: f, x1, y1, x2, y2 } = box;
        if (Math.abs(f - currentFrame) > 0) return; // 0 represents 0 frames from past and future

        // Map coordinates if axes are swapped
        const mappedX1 = isRotated ? y1 : x1;
        const mappedY1 = isRotated ? x1 : y1;
        const mappedX2 = isRotated ? y2 : x2;
        const mappedY2 = isRotated ? x2 : y2;

        const padding = 10; // increase this value to make box bigger

        // Scale and add offsets to move box from element-origin to video-origin
        const bx1 = (mappedX1 * sx) + offsetX - padding;
        const by1 = (mappedY1 * sy) + offsetY - padding;
        const bx2 = (mappedX2 * sx) + offsetX + padding;
        const by2 = (mappedY2 * sy) + offsetY + padding;

        
        const bw = bx2 - bx1;
        const bh = by2 - by1;
        const cs = 12; // corner bracket size

        // Main Box
        ctx.strokeStyle = "#00ff88";
        ctx.lineWidth   = 1;
        ctx.shadowColor = "rgba(0,255,136,0.7)";
        ctx.shadowBlur  = 10;
        ctx.strokeRect(bx1, by1, bw, bh);

        // Corner brackets
        ctx.lineWidth  = 3;
        ctx.shadowBlur = 6;
        [
          [bx1,    by1+cs, bx1,    by1, bx1+cs, by1   ], // top-left
          [bx2-cs, by1,    bx2,    by1, bx2,    by1+cs], // top-right
          [bx1,    by2-cs, bx1,    by2, bx1+cs, by2   ], // bottom-left
          [bx2-cs, by2,    bx2,    by2, bx2,    by2-cs], // bottom-right
        ].forEach(([ax, ay, bx, by, cx, cy]) => {
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.lineTo(cx, cy);
          ctx.stroke();
        });
        ctx.shadowBlur = 0;

        // // Label
        // const label = "";
        // ctx.font         = "bold 11px monospace";
        // ctx.fillStyle    = "#00ff88";
        // ctx.shadowColor  = "rgba(0,0,0,0.8)";
        // ctx.shadowBlur   = 4;
        // ctx.fillText(label, bx1 + 4, by1 - 5 > 10 ? by1 - 5 : by1 + 14);
        // ctx.shadowBlur   = 0;
      });

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [boxes, fps, startTime, endTime, frameWidth, frameHeight]);

  // ── CONTROLS ─────────────────────────────────────────────────
  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { v.play(); setIsPlaying(true); }
    else          { v.pause(); setIsPlaying(false); }
  }, []);

  const skipTime = useCallback((s) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + s));
  }, []);

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setIsMuted(v.muted);
  }, []);

  const handleVolumeChange = useCallback((val) => {
    const v = videoRef.current;
    if (!v) return;
    const c = Math.max(0, Math.min(1, val));
    v.volume = c;
    setVolume(c);
    if (c > 0) { v.muted = false; setIsMuted(false); }
  }, []);

  const toggleFullscreen = useCallback(() => {
    const c = containerRef.current;
    if (!c) return;
    if (!document.fullscreenElement) c.requestFullscreen().catch(console.error);
    else document.exitFullscreen();
  }, []);

  const resetTimeout = useCallback(() => {
    if (controlsTimeout.current) clearTimeout(controlsTimeout.current);
    setShowControls(true);
    if (isPlaying)
      controlsTimeout.current = setTimeout(() => setShowControls(false), 3000);
  }, [isPlaying]);

  useEffect(() => {
    resetTimeout();
    return () => { if (controlsTimeout.current) clearTimeout(controlsTimeout.current); };
  }, [resetTimeout]);

  useEffect(() => {
    const onKey = (e) => {
      switch (e.key.toLowerCase()) {
        case " ": case "k": e.preventDefault(); togglePlay();       break;
        case "arrowleft":   e.preventDefault(); skipTime(-5);       break;
        case "arrowright":  e.preventDefault(); skipTime(5);        break;
        case "m":           e.preventDefault(); toggleMute();       break;
        case "f":           e.preventDefault(); toggleFullscreen(); break;
        default: break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, skipTime, toggleMute, toggleFullscreen]);

  const handleSeek = useCallback((e) => {
    const v = videoRef.current;
    if (!v || !duration) return;
    const r = e.currentTarget.getBoundingClientRect();
    v.currentTime = ((e.clientX - r.left) / r.width) * duration;
  }, [duration]);

  const handleSpeedChange = useCallback((s) => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = s;
    setPlaybackSpeed(s);
    setShowSettings(false);
  }, []);

  const fmt = (s) => {
    if (!s || isNaN(s)) return "00:00:00";
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = Math.floor(s % 60);
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const pct  = duration > 0 ? (currentTime / duration) * 100 : 0;
  const hovP = hoveredTime && duration > 0 ? (hoveredTime / duration) * 100 : null;

  const getHighlights = () => {
    if (Array.isArray(startTime) && Array.isArray(endTime)) {
      return startTime.map((s, i) => ({ s, e: endTime[i] }));
    } else if (startTime > 0 || endTime) {
      return [{ s: startTime, e: endTime }];
    }
    return [];
  };
  const highlights = getHighlights();

  return (
    <div
      ref={containerRef}
      className={`relative bg-black select-none ${isFullscreen ? "flex flex-col w-full h-full" : ""}`}
      onMouseMove={resetTimeout}
      onMouseEnter={() => setShowControls(true)}
      onMouseLeave={() => isPlaying && setShowControls(false)}
    >
      <div className={`relative w-full ${isFullscreen ? "flex-1 min-h-0" : ""}`}>
        <video
          ref={videoRef}
          src={s3Url}
          className={`block w-full cursor-pointer ${isFullscreen ? "h-full object-contain" : ""}`}
          style={isFullscreen ? {} : { maxHeight: "55vh" }}
          onClick={togglePlay}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
        />

        <canvas
          ref={canvasRef}
          className="absolute inset-0 pointer-events-none"
          style={{ width: "100%", height: "100%" }}
        />

        {isBuffering && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 pointer-events-none">
            <div className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin" />
          </div>
        )}

        {!isPlaying && !isBuffering && (
          <div
            className="absolute inset-0 flex items-center justify-center cursor-pointer"
            onClick={togglePlay}
          >
            <div className="bg-white/90 rounded-full p-4 hover:scale-110 transition-all shadow-xl">
              <Play className="w-8 h-8 text-black" fill="currentColor" />
            </div>
          </div>
        )}

        {boxes?.length > 0 && (
          <div className="absolute top-2 right-2 px-2 py-1 bg-black/70 rounded border border-green-500/30 flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
            <span className="text-green-400 text-xs font-mono">AI Detection</span>
          </div>
        )}
      </div>

      <div className={`transition-opacity duration-300 ${showControls || !isPlaying ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
        <div className="bg-black px-3 pb-2 pt-2">
          <div
            className="relative w-full rounded-full mb-2 cursor-pointer group/p"
            style={{ height: "3px", background: "rgba(255,255,255,0.2)" }}
            onClick={handleSeek}
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setHoveredTime(((e.clientX - r.left) / r.width) * duration);
            }}
            onMouseLeave={() => setHoveredTime(null)}
          >
            {highlights.map((h, i) => {
              const hs = duration > 0 ? (h.s / duration) * 100 : 0;
              const he = duration > 0 && h.e ? (h.e / duration) * 100 : 100;
              return (
                <div
                  key={i}
                  className="absolute h-full bg-yellow-400/30 rounded-full"
                  style={{ left: `${hs}%`, width: `${Math.max(0, he - hs)}%` }}
                />
              );
            })}
            <div className="absolute h-full bg-red-500 rounded-full" style={{ width: `${pct}%` }} />
            {hovP !== null && (
              <div
                className="absolute -top-7 -translate-x-1/2 px-1.5 py-0.5 bg-black/90 rounded text-xs text-white whitespace-nowrap"
                style={{ left: `${hovP}%` }}
              >
                {fmt(hoveredTime)}
              </div>
            )}
            <div
              className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-red-500 rounded-full opacity-0 group-hover/p:opacity-100"
              style={{ left: `${pct}%`, marginLeft: "-6px" }}
            />
          </div>

          <div className="flex items-center gap-1">
            <button onClick={togglePlay} className="text-white p-1 hover:scale-110 transition-transform">
              {isPlaying ? <Pause className="w-5 h-5" fill="white" /> : <Play className="w-5 h-5" fill="white" />}
            </button>
            <button onClick={() => skipTime(-10)} className="text-white/60 hover:text-white p-1">
              <SkipBack className="w-4 h-4" />
            </button>
            <button onClick={() => skipTime(10)} className="text-white/60 hover:text-white p-1">
              <SkipForward className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1 group/v">
              <button onClick={toggleMute} className="text-white/60 hover:text-white p-1">
                {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range" min="0" max="1" step="0.05" value={isMuted ? 0 : volume}
                onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                className="w-0 group-hover/v:w-14 transition-all duration-200 h-1 accent-white cursor-pointer"
              />
            </div>

            <span className="flex-1 text-xs text-white/70 ml-1">
              {fmt(currentTime)} / {fmt(duration)}
              {highlights.length > 0 && (
                <span className="ml-2 text-yellow-400">
                  • {highlights.length === 1 
                      ? `${fmt(highlights[0].s)}–${fmt(highlights[0].e || duration)}`
                      : `${highlights.length} matches`}
                </span>
              )}
            </span>

            <div className="relative">
              <button
                onClick={() => setShowSettings(!showSettings)}
                className="text-white/60 hover:text-white text-xs font-semibold px-2 py-1 hover:bg-white/10 rounded"
              >
                {playbackSpeed}x
              </button>
              {showSettings && (
                <div className="absolute bottom-full right-0 mb-1 bg-[#111] border border-white/10 rounded-lg overflow-hidden min-w-[110px] shadow-xl z-50">
                  <div className="px-3 py-1 text-xs text-white/40 border-b border-white/10">Speed</div>
                  {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => (
                    <button
                      key={s}
                      onClick={() => handleSpeedChange(s)}
                      className={`w-full px-3 py-1.5 text-xs text-left hover:bg-white/10 flex justify-between ${playbackSpeed === s ? "text-white" : "text-white/50"}`}
                    >
                      <span>{s === 1 ? "Normal" : `${s}x`}</span>
                      {playbackSpeed === s && <span>✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={async () => {
                try {
                  if (document.pictureInPictureElement) await document.exitPictureInPicture();
                  else await videoRef.current?.requestPictureInPicture();
                } catch (e) { console.error(e); }
              }}
              className="text-white/60 hover:text-white p-1"
            >
              <PictureInPicture className="w-4 h-4" />
            </button>

            <button onClick={toggleFullscreen} className="text-white/60 hover:text-white p-1">
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}