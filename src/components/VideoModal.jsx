import { useEffect } from "react";
import { X } from "lucide-react";
import VideoPlayerWithBoxes from "./VideoPlayerWithBoxes";

export default function VideoModal({ isOpen, onClose, segment, segmentIndex }) {
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen || !segment) return null;

  return (
    <div 
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Modal Container */}
      <div 
        className="relative w-full max-w-4xl bg-slate-900 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 z-10 p-2 bg-black/60 hover:bg-black/80 text-white rounded-full transition-colors"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="bg-slate-800 px-5 py-3 border-b border-slate-700">
          <h3 className="text-lg font-semibold text-white">
            Video Segment {segmentIndex}
          </h3>
          <p className="text-sm text-slate-400 mt-1">
            {segment.startTime?.toFixed(2)}s - {segment.endTime?.toFixed(2)}s
            {segment.fps && ` • ${segment.fps} FPS`}
            {segment.boxes && segment.boxes.length > 0 && ` • ${segment.boxes.length} frames`}
          </p>
        </div>

        {/* Video Player */}
        <div className="bg-black">
          <VideoPlayerWithBoxes
            s3Url={segment.s3Url}
            boxes={segment.boxes}
            fps={segment.fps}
            startTime={segment.startTime}
            endTime={segment.endTime}
          />
        </div>
      </div>
    </div>
  );
}
