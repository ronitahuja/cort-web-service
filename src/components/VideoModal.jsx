import { useEffect } from "react";
import { X, Maximize2 } from "lucide-react";
import VideoPlayerWithBoxes from "./VideoPlayerWithBoxes";

export default function VideoModal({ isOpen, onClose, segment, segmentIndex }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    if (isOpen) {
      document.addEventListener("keydown", onKey);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen || !segment) return null;

  return (
    // ✅ Full viewport overlay, flex centers modal both vertically and horizontally
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm" onClick={onClose}>
      <div
        className="relative bg-slate-900 rounded-xl border border-white/10 shadow-2xl w-full"
        style={{ maxWidth: "500px" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-800 border-b border-white/10">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <span className="w-5 h-5 flex items-center justify-center bg-gradient-to-br from-blue-600 to-cyan-600 rounded text-xs">
                {segmentIndex}
              </span>
              Segment {segmentIndex}
            </h3>
            <div className="flex items-center gap-3 text-xs text-slate-400 mt-0.5">
              <span className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 bg-cyan-500 rounded-full animate-pulse" />
                {segment.startTime?.toFixed(2)}s – {segment.endTime?.toFixed(2)}s
              </span>
              {segment.fps && (
                <span className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                  {segment.fps} FPS
                </span>
              )}
              {segment.boxes?.length > 0 && (
                <span className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 bg-yellow-500 rounded-full" />
                  {segment.boxes.length} frames
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => window.open(segment.s3Url, "_blank")} className="p-1.5 hover:bg-white/10 text-slate-400 hover:text-white rounded transition-all" title="Open in new tab">
              <Maximize2 className="w-4 h-4" />
            </button>
            <button onClick={onClose} className="p-1.5 hover:bg-white/10 text-slate-400 hover:text-white rounded transition-all">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Player */}
        <div className="bg-black overflow-hidden">
          <VideoPlayerWithBoxes
            s3Url={segment.s3Url}
            boxes={segment.boxes}
            fps={segment.fps}
            startTime={segment.startTime}
            endTime={segment.endTime}
            frameWidth={segment.frameWidth}   
            frameHeight={segment.frameHeight} 
          />
        </div>

        {/* Footer */}
        {segment.boxes?.length > 0 && (
          <div className="px-4 py-2 bg-slate-800 border-t border-white/10 flex items-center justify-between text-xs">
            <span className="text-slate-400">
              <span className="text-green-400 font-semibold">AI Detection:</span> Person tracked across {segment.boxes.length} frames
            </span>
            <div className="flex items-center gap-1.5 text-slate-500">
              <kbd className="px-1.5 py-0.5 bg-slate-700 rounded">Esc</kbd> Close
            </div>
          </div>
        )}
      </div>
    </div>
  );
}