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
  frameWidth = null,   // ← NEW: pass from segment data
  frameHeight = null,  // ← NEW: pass from segment data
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
    v.addEventListener("loadedmetadata", onMeta);
    v.addEventListener("timeupdate",     onTime);
    v.addEventListener("waiting",        onWait);
    v.addEventListener("canplay",        onCan);
    v.addEventListener("playing",        onCan);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      v.removeEventListener("loadedmetadata", onMeta);
      v.removeEventListener("timeupdate",     onTime);
      v.removeEventListener("waiting",        onWait);
      v.removeEventListener("canplay",        onCan);
      v.removeEventListener("playing",        onCan);
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, []);

  // ── BOUNDING BOXES ───────────────────────────────────────────
  useEffect(() => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !boxes?.length) return;

    const ctx = canvas.getContext("2d");
    let animId;

    const loop = () => {
      // ✅ FIX 1: Wait until video has real dimensions
      if (!video.videoWidth || !video.videoHeight) {
        animId = requestAnimationFrame(loop);
        return;
      }

      // ✅ FIX 2: Use the actual rendered pixel size of the video element
      // getBoundingClientRect() gives real rendered dimensions,
      // unlike clientWidth which can be 0 before layout is complete
      const rect = video.getBoundingClientRect();
      const dW = rect.width;
      const dH = rect.height;

      if (dW === 0 || dH === 0) {
        animId = requestAnimationFrame(loop);
        return;
      }

      // ✅ FIX 3: Always set canvas pixel dimensions to match rendered video size
      // Without this, canvas has 300x150 default size and boxes appear in wrong place
      if (canvas.width !== dW || canvas.height !== dH) {
        canvas.width  = dW;
        canvas.height = dH;
      }

      ctx.clearRect(0, 0, dW, dH);

      const t = video.currentTime;
      if (endTime && t > endTime) {
        animId = requestAnimationFrame(loop);
        return;
      }

      // ✅ FIX 4: Detect phone video rotation and swap axes accordingly
      //
      // The core problem: phone videos recorded in portrait mode have rotation
      // metadata (EXIF). The BROWSER respects this metadata and displays the
      // video upright — so browser reports videoWidth=478, videoHeight=850.
      // But OpenCV IGNORES rotation metadata and reads raw sensor pixels —
      // so it stored coordinates against a 850×478 (landscape) frame.
      //
      // How to detect: if the browser's videoWidth matches the backend's
      // frameHeight (or vice versa), the axes are swapped.
      //
      // frameWidth/frameHeight come from the segment props (passed from API response).
      const browserW = video.videoWidth;   // what browser sees after rotation
      const browserH = video.videoHeight;

      // Are the OpenCV and browser dimensions swapped?
      const isRotated =
        frameWidth && frameHeight &&
        Math.abs(browserW - frameHeight) < 5 &&   // 5px tolerance for rounding
        Math.abs(browserH - frameWidth)  < 5;

      // Use the OpenCV native dimensions for scaling (what coords were stored against)
      // If rotated: coords were stored in (frameWidth × frameHeight) = (850 × 478) space
      //             but browser displays (478 × 850), so we swap which dimension we scale by
      const coordSpaceW = isRotated ? frameHeight : (frameWidth || browserW);
      const coordSpaceH = isRotated ? frameWidth  : (frameHeight || browserH);

      const sx = dW / coordSpaceW;
      const sy = dH / coordSpaceH;

      // ✅ FIX 5: Use GLOBAL frame number (not relative to segment start)
      const currentFrame = Math.round(t * fps);

      // Draw only boxes matching the current frame (tolerance = 2 frames)
      boxes.forEach((box) => {
        if (!box || typeof box !== "object") return;
        const { frame: f, x1, y1, x2, y2 } = box;
        if (Math.abs(f - currentFrame) > 2) return;

        // ✅ FIX: If video is rotated, X in OpenCV space = Y in browser space
        // OpenCV coord (x, y) on a 850×478 frame maps to browser (y, x) on 478×850
        const mappedX1 = isRotated ? y1 : x1;
        const mappedY1 = isRotated ? x1 : y1;
        const mappedX2 = isRotated ? y2 : x2;
        const mappedY2 = isRotated ? x2 : y2;

        // Scale coordinates from OpenCV coord space → rendered display size
        const bx1 = mappedX1 * sx;
        const by1 = mappedY1 * sy;
        const bx2 = mappedX2 * sx;
        const by2 = mappedY2 * sy;
        const bw  = bx2 - bx1;
        const bh  = by2 - by1;
        const cs  = 12; // corner bracket size

        // Main rectangle
        ctx.strokeStyle = "#00ff88";
        ctx.lineWidth   = 2;
        ctx.shadowColor = "rgba(0,255,136,0.7)";
        ctx.shadowBlur  = 10;
        ctx.strokeRect(bx1, by1, bw, bh);

        // Corner brackets (decorative L-shapes at each corner)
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

        // ✅ Label above the box
        const label = "Person";
        ctx.font         = "bold 11px monospace";
        ctx.fillStyle    = "#00ff88";
        ctx.shadowColor  = "rgba(0,0,0,0.8)";
        ctx.shadowBlur   = 4;
        ctx.fillText(label, bx1 + 4, by1 - 5 > 10 ? by1 - 5 : by1 + 14);
        ctx.shadowBlur   = 0;
      });

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);

  // Re-run if any of these change
  }, [boxes, fps, startTime, endTime]);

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
    if (!s || isNaN(s)) return "0:00";
    return `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, "0")}`;
  };

  const pct  = duration > 0 ? (currentTime / duration) * 100 : 0;
  const segS = duration > 0 ? (startTime / duration) * 100 : 0;
  const segE = duration > 0 && endTime ? (endTime / duration) * 100 : 100;
  const hovP = hoveredTime && duration > 0 ? (hoveredTime / duration) * 100 : null;

  return (
    <div
      ref={containerRef}
      className="relative bg-black select-none"
      onMouseMove={resetTimeout}
      onMouseEnter={() => setShowControls(true)}
      onMouseLeave={() => isPlaying && setShowControls(false)}
    >
      {/* Video + Canvas wrapper — position:relative so canvas can overlay exactly */}
      <div className="relative w-full">
        <video
          ref={videoRef}
          src={s3Url}
          className="block w-full cursor-pointer"
          style={{ maxHeight: "55vh" }}
          onClick={togglePlay}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
        />

        {/* ✅ Canvas overlaid on video — must match video element exactly */}
        {/* pointer-events-none so clicks pass through to the video element */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 pointer-events-none"
          style={{
            width:  "100%",
            height: "100%",
            // These style dimensions make it visually fill the video,
            // but canvas.width/canvas.height (set in loop) control actual resolution
          }}
        />

        {/* Buffering spinner */}
        {isBuffering && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 pointer-events-none">
            <div className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin" />
          </div>
        )}

        {/* Center play button overlay */}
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

        {/* AI Detection badge */}
        {boxes?.length > 0 && (
          <div className="absolute top-2 right-2 px-2 py-1 bg-black/70 rounded border border-green-500/30 flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
            <span className="text-green-400 text-xs font-mono">AI Detection</span>
          </div>
        )}
      </div>

      {/* Controls bar */}
      <div className={`transition-opacity duration-300 ${showControls || !isPlaying ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
        <div className="bg-black px-3 pb-2 pt-2">

          {/* Progress bar */}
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
            {/* Segment highlight */}
            <div
              className="absolute h-full bg-yellow-400/30 rounded-full"
              style={{ left: `${segS}%`, width: `${segE - segS}%` }}
            />
            {/* Playhead */}
            <div className="absolute h-full bg-red-500 rounded-full" style={{ width: `${pct}%` }} />
            {/* Hover time tooltip */}
            {hovP !== null && (
              <div
                className="absolute -top-7 -translate-x-1/2 px-1.5 py-0.5 bg-black/90 rounded text-xs text-white whitespace-nowrap"
                style={{ left: `${hovP}%` }}
              >
                {fmt(hoveredTime)}
              </div>
            )}
            {/* Scrubber dot */}
            <div
              className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-red-500 rounded-full opacity-0 group-hover/p:opacity-100"
              style={{ left: `${pct}%`, marginLeft: "-6px" }}
            />
          </div>

          {/* Buttons row */}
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
              {(startTime > 0 || endTime) && (
                <span className="ml-2 text-yellow-400">
                  • {fmt(startTime)}–{fmt(endTime || duration)}
                </span>
              )}
            </span>

            {/* Playback speed */}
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

            {/* Picture-in-picture */}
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

            {/* Fullscreen */}
            <button onClick={toggleFullscreen} className="text-white/60 hover:text-white p-1">
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}