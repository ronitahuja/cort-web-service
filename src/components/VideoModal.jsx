import { useEffect, useState, useCallback } from "react";
import { X, ExternalLink } from "lucide-react";
import VideoPlayerWithBoxes from "./VideoPlayerWithBoxes";

function formatTime(seconds) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export default function VideoModal({ isOpen, onClose, onReopen, segment, segmentIndex }) {
  const [isPiPActive, setIsPiPActive] = useState(false);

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

  useEffect(() => {
    const onEnterPiP = () => setIsPiPActive(true);
    const onLeavePiP = () => setIsPiPActive(false);
    document.addEventListener("enterpictureinpicture", onEnterPiP, true);
    document.addEventListener("leavepictureinpicture", onLeavePiP, true);
    return () => {
      document.removeEventListener("enterpictureinpicture", onEnterPiP, true);
      document.removeEventListener("leavepictureinpicture", onLeavePiP, true);
    };
  }, []);

  const handleLeavePiP = useCallback(() => {
    setIsPiPActive(false);
    if (onReopen) onReopen();
  }, [onReopen]);

  const shouldMount = isOpen || isPiPActive;
  if (!shouldMount || !segment) return null;

  const isVisible = isOpen;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md transition-opacity duration-200 ${isVisible ? "opacity-100" : "opacity-0 pointer-events-none"}`}
      onClick={onClose}
    >
      <div
        className={`relative w-full transition-all duration-200 animate-scale-in ${isVisible ? "scale-100" : "scale-95"}`}
        style={{
          maxWidth: "500px",
          background: 'linear-gradient(135deg, rgba(12, 16, 31, 0.98), rgba(15, 23, 42, 0.98))',
          border: '1px solid rgba(59, 108, 247, 0.1)',
          borderRadius: '1rem',
          boxShadow: '0 25px 80px rgba(0, 0, 0, 0.5), 0 0 40px rgba(59, 108, 247, 0.05)',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3" style={{ background: 'rgba(15, 23, 42, 0.6)', borderBottom: '1px solid rgba(59, 108, 247, 0.06)' }}>
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              Segment {segmentIndex}
            </h3>
            <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
              <span className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 bg-brand-500 rounded-full animate-pulse" />
                <span className="font-mono">{formatTime(segment.startTime)} – {formatTime(segment.endTime)}</span>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-0.5">
            <button
              onClick={() => window.open(segment.s3Url, "_blank")}
              className="p-1.5 hover:bg-white/5 text-slate-500 hover:text-white rounded-lg transition-all"
              title="Open in new tab"
            >
              <ExternalLink className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-white/5 text-slate-500 hover:text-white rounded-lg transition-all"
            >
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
            onLeavePiP={handleLeavePiP}
          />
        </div>

        {/* Footer */}
        {segment.boxes?.length > 0 && (
          <div className="px-4 py-2 flex items-center justify-between text-xs" style={{ background: 'rgba(15, 23, 42, 0.6)', borderTop: '1px solid rgba(59, 108, 247, 0.06)' }}>
            <div className="flex items-center gap-1.5 text-slate-600">
              <kbd className="px-1.5 py-0.5 rounded text-[10px] font-mono" style={{ background: 'rgba(59, 108, 247, 0.06)', border: '1px solid rgba(59, 108, 247, 0.08)' }}>Esc</kbd>
              <span>Close</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}