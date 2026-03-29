import { useState, useCallback, memo, useMemo, useEffect, useRef } from "react";
import { Film, Trash2, Search, Calendar, Video, AlertCircle, RefreshCw, XCircle } from "lucide-react";
import { apiService } from "../services/api";
import { logger } from "../utils/logger";

const VideoLibrary = memo(() => {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [error, setError] = useState(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;

    const fetchVideos = async () => {
      setLoading(true);
      setError(null);
      
      try {
        const response = await apiService.getUserVideos({});

        if (isMountedRef.current) {
          if (response.success && response.data?.videos) {
            setVideos(response.data.videos);
            logger.info(`Fetched ${response.data.videos.length} videos`);
          } else {
            setError(response.error || "Failed to fetch videos");
          }
        }
      } catch (err) {
        if (isMountedRef.current) {
          logger.error("Failed to fetch videos:", err);
          setError("Failed to fetch videos. Please try again.");
        }
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
        }
      }
    };

    fetchVideos();

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await apiService.getUserVideos({});
      
      if (response.success && response.data?.videos) {
        setVideos(response.data.videos);
        logger.info("Videos refreshed successfully");
      } else {
        setError(response.error || "Failed to refresh videos");
      }
    } catch (err) {
      logger.error("Failed to refresh videos:", err);
      setError("Failed to refresh videos. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  const filteredVideos = useMemo(() => {
    if (!searchTerm) return videos;
    
    const search = searchTerm.toLowerCase();
    return videos.filter(
      (video) =>
        video.fileName?.toLowerCase().includes(search) ||
        video.cameraId?.toLowerCase().includes(search) ||
        video.jobId?.toLowerCase().includes(search)
    );
  }, [videos, searchTerm]);

  const handleDelete = useCallback((videoId) => {
    setDeleteConfirm(videoId);
  }, []);

  const confirmDelete = useCallback(async () => {
    if (!deleteConfirm) return;

    try {
      setVideos(prevVideos => prevVideos.filter(v => v.jobId !== deleteConfirm));
      logger.info(`Video ${deleteConfirm} deleted`);
    } catch (err) {
      logger.error("Failed to delete video:", err);
      setError("Failed to delete video. Please try again.");
    } finally {
      setDeleteConfirm(null);
    }
  }, [deleteConfirm]);

  const cancelDelete = useCallback(() => {
    setDeleteConfirm(null);
  }, []);

  const handleSearchChange = useCallback((e) => {
    setSearchTerm(e.target.value);
  }, []);

  const formatTimestamp = useCallback((timestamp) => {
    if (!timestamp) return "N/A";
    try {
      const date = new Date(timestamp);
      if (isNaN(date.getTime())) return "N/A";
      return date.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "N/A";
    }
  }, []);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Video Library</h2>
          <p className="text-sm text-slate-500 mt-1">
            View and manage all uploaded videos
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-white transition-all disabled:opacity-50"
          style={{ background: 'rgba(59, 108, 247, 0.06)', border: '1px solid rgba(59, 108, 247, 0.1)' }}
          aria-label="Refresh videos"
        >
          <RefreshCw
            className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="p-4 rounded-xl flex items-start gap-3" style={{ background: 'rgba(239, 68, 68, 0.06)', border: '1px solid rgba(239, 68, 68, 0.15)' }}>
          <XCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-red-400 text-sm">Error</p>
            <p className="text-sm text-red-300/80 mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          type="text"
          value={searchTerm}
          onChange={handleSearchChange}
          placeholder="Search by filename, camera ID, or job ID..."
          className="input-field pl-11 pr-4 py-3 text-sm"
        />
      </div>

      {/* Loading State */}
      {loading && videos.length === 0 ? (
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="relative">
            <div className="w-12 h-12 rounded-full border-2 border-brand-500/20 border-t-brand-500 animate-spin"></div>
          </div>
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="glass-card p-14 text-center">
          <div className="w-16 h-16 mx-auto rounded-xl flex items-center justify-center mb-5" style={{ background: 'rgba(59, 108, 247, 0.06)', border: '1px solid rgba(59, 108, 247, 0.1)' }}>
            {searchTerm ? (
              <AlertCircle className="w-8 h-8 text-slate-500" />
            ) : (
              <Film className="w-8 h-8 text-slate-500" />
            )}
          </div>
          <h3 className="text-lg font-semibold text-white mb-2">
            {searchTerm ? "No Videos Found" : "No Videos Yet"}
          </h3>
          <p className="text-sm text-slate-500">
            {searchTerm
              ? "Try adjusting your search terms"
              : "Upload videos in the Post Event service to see them here"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredVideos.map((video) => (
            <VideoCard
              key={video.jobId}
              video={video}
              onDelete={handleDelete}
              formatTimestamp={formatTimestamp}
            />
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <DeleteConfirmModal
          jobId={deleteConfirm}
          onConfirm={confirmDelete}
          onCancel={cancelDelete}
        />
      )}
    </div>
  );
});

// Memoized Video Card
const VideoCard = memo(({ video, onDelete, formatTimestamp }) => (
  <div className="glass-card p-5 transition-all duration-200">
    <div className="flex items-start gap-3.5">
      {/* Video Icon */}
      <div className="p-2.5 rounded-xl flex-shrink-0" style={{ background: 'linear-gradient(135deg, rgba(59, 108, 247, 0.15), rgba(37, 80, 237, 0.1))', border: '1px solid rgba(59, 108, 247, 0.1)' }}>
        <Film className="w-5 h-5 text-brand-400" />
      </div>

      {/* Video Info */}
      <div className="flex-1 min-w-0">
        <h3 className="text-base font-semibold text-white mb-0.5 truncate">
          {video.fileName || "Unknown"}
        </h3>
        <p className="text-[11px] text-slate-500 font-mono mb-2 truncate">
          Job ID: {video.jobId}
        </p>
        
        {/* Details */}
        <div className="space-y-1 mb-3">
          {video.cameraId && (
            <div className="flex items-center gap-2 text-xs">
              <Video className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
              <span className="text-slate-400 truncate">
                Camera: {video.cameraId}
              </span>
            </div>
          )}
          <div className="flex items-center gap-2 text-xs">
            <Calendar className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
            <span className="text-slate-400 truncate">
              {formatTimestamp(video.timestamp)}
            </span>
          </div>
        </div>

        {/* Status Badge */}
        <div
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold"
          style={{ color: '#34d399', background: 'rgba(34, 197, 94, 0.06)', border: '1px solid rgba(34, 197, 94, 0.15)' }}
        >
          <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></div>
          {video.status || "UPLOADED"}
        </div>
      </div>

      {/* Delete Button */}
      <button
        onClick={() => onDelete(video.jobId)}
        className="p-2 rounded-lg transition-all group hover:bg-red-500/10"
        style={{ border: '1px solid transparent' }}
        title="Delete video"
        aria-label="Delete video"
      >
        <Trash2 className="w-4 h-4 text-slate-500 group-hover:text-red-400 transition-colors" />
      </button>
    </div>
  </div>
));

// Memoized Delete Confirmation Modal
const DeleteConfirmModal = memo(({ jobId, onConfirm, onCancel }) => (
  <>
    {/* Backdrop */}
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
      onClick={onCancel}
    />

    {/* Modal */}
    <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-md">
      <div className="glass-card p-6 m-4 animate-scale-in">
        <div className="flex items-start gap-4 mb-5">
          <div className="p-2.5 rounded-xl" style={{ background: 'rgba(239, 68, 68, 0.06)', border: '1px solid rgba(239, 68, 68, 0.1)' }}>
            <AlertCircle className="w-5 h-5 text-red-400" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-white mb-1.5">
              Delete Video
            </h3>
            <p className="text-sm text-slate-400">
              Are you sure you want to delete this video? This action
              cannot be undone.
            </p>
            <p className="text-[11px] text-slate-600 mt-2 font-mono break-all">
              Job ID: {jobId}
            </p>
          </div>
        </div>

        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-white transition-colors"
            style={{ background: 'rgba(59, 108, 247, 0.06)', border: '1px solid rgba(59, 108, 247, 0.1)' }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-sm font-medium transition-colors flex items-center gap-2"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>
      </div>
    </div>
  </>
));

VideoCard.displayName = "VideoCard";
DeleteConfirmModal.displayName = "DeleteConfirmModal";
VideoLibrary.displayName = "VideoLibrary";

export default VideoLibrary;
