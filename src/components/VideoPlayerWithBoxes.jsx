// VideoPlayerWithBoxes.jsx
import { useRef, useEffect, useState } from "react";
import { Play, Pause, Maximize2 } from "lucide-react";

export default function VideoPlayerWithBoxes({ s3Url, boxes = [], fps = 30, startTime = 0, endTime = null }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      setDuration(video.duration);
    };

    const handleTimeUpdate = () => {
      setCurrentTime(video.currentTime);
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('timeupdate', handleTimeUpdate);

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (!Array.isArray(boxes) || boxes.length === 0) {
      return;
    }

    let animId;

    const loop = () => {
      if (!video.videoWidth || !video.videoHeight) {
        animId = requestAnimationFrame(loop);
        return;
      }

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const currentVideoTime = video.currentTime;
      const relativeTime = currentVideoTime - startTime;
      const currentFrame = Math.round(relativeTime * fps);

      // Only draw boxes if we're within the segment range
      if (currentVideoTime >= startTime && (!endTime || currentVideoTime <= endTime)) {
        boxes.forEach((box) => {
          if (typeof box === 'object' && box !== null) {
            const { frame, x1, y1, x2, y2 } = box;
            
            if (frame !== undefined) {
              if (Math.abs(frame - currentFrame) <= 1) {
                drawBox(ctx, x1, y1, x2, y2);
              }
            } else {
              drawBox(ctx, x1, y1, x2, y2);
            }
          }
        });
      }

      animId = requestAnimationFrame(loop);
    };

    const drawBox = (ctx, x1, y1, x2, y2) => {
      if (x1 !== undefined && y1 !== undefined && x2 !== undefined && y2 !== undefined) {
        ctx.strokeStyle = "#00FF00";
        ctx.lineWidth = 3;
        ctx.shadowColor = "rgba(0, 255, 0, 0.5)";
        ctx.shadowBlur = 5;
        ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
        ctx.shadowBlur = 0;
      }
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [boxes, fps, startTime, endTime]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const toggleFullscreen = () => {
    const container = containerRef.current;
    if (!container) return;

    if (!document.fullscreenElement) {
      container.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  const handleSeek = (e) => {
    const video = videoRef.current;
    if (!video || !duration) return;
    
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = x / rect.width;
    video.currentTime = percentage * duration;
  };

  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0;
  const segmentStartPercentage = duration > 0 ? (startTime / duration) * 100 : 0;
  const segmentEndPercentage = duration > 0 && endTime ? (endTime / duration) * 100 : 100;

  return (
    <div ref={containerRef} className="relative group bg-black">
      <div className="relative" style={{ width: "100%", paddingBottom: "56.25%" }}>
        <video
          ref={videoRef}
          src={s3Url}
          className="absolute inset-0 w-full h-full object-contain"
          onClick={togglePlay}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
        />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ objectFit: "contain" }}
        />
      </div>

      {/* Controls */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 to-transparent p-3 opacity-0 group-hover:opacity-100 transition-opacity">
        {/* Progress Bar */}
        <div 
          className="relative w-full h-1.5 bg-slate-700 rounded-full mb-3 cursor-pointer group/progress"
          onClick={handleSeek}
        >
          {/* Segment Highlight */}
          <div 
            className="absolute h-full bg-yellow-400/60 rounded-full"
            style={{ 
              left: `${segmentStartPercentage}%`, 
              width: `${segmentEndPercentage - segmentStartPercentage}%`
            }}
          />
          
          {/* Progress */}
          <div 
            className="absolute h-full bg-cyan-500 rounded-full transition-all"
            style={{ width: `${progressPercentage}%` }}
          />

          {/* Hover indicator */}
          <div className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow-lg opacity-0 group-hover/progress:opacity-100 transition-opacity" 
               style={{ left: `${progressPercentage}%`, marginLeft: '-6px' }}
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={togglePlay}
            className="text-white hover:text-cyan-400 transition-colors"
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? (
              <Pause className="w-5 h-5" />
            ) : (
              <Play className="w-5 h-5" />
            )}
          </button>

          <div className="flex-1 text-xs text-white/80">
            {formatTime(currentTime)} / {formatTime(duration)}
            <span className="mx-2">•</span>
            <span className="text-yellow-400">
              {formatTime(startTime)} - {formatTime(endTime || duration)}
            </span>
          </div>

          <button
            onClick={toggleFullscreen}
            className="text-white hover:text-cyan-400 transition-colors"
            aria-label="Fullscreen"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Play overlay */}
      {!isPlaying && (
        <div 
          className="absolute inset-0 flex items-center justify-center bg-black/30 cursor-pointer"
          onClick={togglePlay}
        >
          <div className="bg-cyan-500/90 rounded-full p-4 hover:bg-cyan-400 transition-colors">
            <Play className="w-12 h-12 text-white" />
          </div>
        </div>
      )}
    </div>
  );
}
