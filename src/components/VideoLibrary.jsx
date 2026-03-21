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

  // Fetch videos from backend when component mounts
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

  // Manual refresh function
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

  // Memoize filtered videos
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
      // TODO: Call backend API to delete video when endpoint is ready
      // const response = await apiService.deleteVideo(deleteConfirm);
      // if (response.success) {
        
      // Remove from local state (optimistic update)
      setVideos(prevVideos => prevVideos.filter(v => v.jobId !== deleteConfirm));
      logger.info(`Video ${deleteConfirm} deleted`);
      // }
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Video Library</h2>
          <p className="text-slate-400">
            View and manage all uploaded videos
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors disabled:opacity-50"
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
        <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-lg flex items-start gap-3">
          <XCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-red-400">Error</p>
            <p className="text-sm text-red-300">{error}</p>
          </div>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
        <input
          type="text"
          value={searchTerm}
          onChange={handleSearchChange}
          placeholder="Search by filename, camera ID, or job ID..."
          className="w-full pl-12 pr-4 py-3 bg-slate-900/50 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-colors"
        />
      </div>

      {/* Loading State */}
      {loading && videos.length === 0 ? (
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-12 w-12 border-2 border-cyan-500 border-t-transparent"></div>
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <div className="w-20 h-20 mx-auto bg-slate-800 rounded-full flex items-center justify-center mb-4">
            {searchTerm ? (
              <AlertCircle className="w-10 h-10 text-slate-500" />
            ) : (
              <Film className="w-10 h-10 text-slate-500" />
            )}
          </div>
          <h3 className="text-lg font-semibold text-white mb-2">
            {searchTerm ? "No Videos Found" : "No Videos Yet"}
          </h3>
          <p className="text-slate-400">
            {searchTerm
              ? "Try adjusting your search terms"
              : "Upload videos in the Post Event service to see them here"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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

// Memoized Video Card component
const VideoCard = memo(({ video, onDelete, formatTimestamp }) => (
  <div className="glass-card p-6 hover:border-cyan-500/30 transition-all duration-200">
    <div className="flex items-start gap-4">
      {/* Video Icon */}
      <div className="p-3 bg-gradient-to-br from-blue-600 to-cyan-600 rounded-lg flex-shrink-0">
        <Film className="w-6 h-6 text-white" />
      </div>

      {/* Video Info */}
      <div className="flex-1 min-w-0">
        <h3 className="text-lg font-semibold text-white mb-1 truncate">
          {video.fileName || "Unknown"}
        </h3>
        <p className="text-xs text-slate-400 font-mono mb-2 truncate">
          Job ID: {video.jobId}
        </p>
        
        {/* Details */}
        <div className="space-y-1.5 mb-3">
          {video.cameraId && (
            <div className="flex items-center gap-2 text-sm">
              <Video className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <span className="text-slate-300 truncate">
                Camera: {video.cameraId}
              </span>
            </div>
          )}
          <div className="flex items-center gap-2 text-sm">
            <Calendar className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <span className="text-slate-300 truncate">
              {formatTimestamp(video.timestamp)}
            </span>
          </div>
        </div>

        {/* Status Badge */}
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-green-400/10 text-green-400 border border-green-400/30">
          <div className="w-1.5 h-1.5 bg-green-400 rounded-full"></div>
          {video.status || "UPLOADED"}
        </div>
      </div>

      {/* Delete Button */}
      <button
        onClick={() => onDelete(video.jobId)}
        className="p-2 hover:bg-red-500/10 rounded-lg transition-colors group"
        title="Delete video"
        aria-label="Delete video"
      >
        <Trash2 className="w-5 h-5 text-slate-400 group-hover:text-red-400 transition-colors" />
      </button>
    </div>
  </div>
));

// Memoized Delete Confirmation Modal
const DeleteConfirmModal = memo(({ jobId, onConfirm, onCancel }) => (
  <>
    {/* Backdrop */}
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
      onClick={onCancel}
    />

    {/* Modal */}
    <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-md">
      <div className="glass-card p-6 m-4">
        <div className="flex items-start gap-4 mb-4">
          <div className="p-3 bg-red-500/10 rounded-lg">
            <AlertCircle className="w-6 h-6 text-red-400" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-white mb-2">
              Delete Video
            </h3>
            <p className="text-sm text-slate-400">
              Are you sure you want to delete this video? This action
              cannot be undone.
            </p>
            <p className="text-xs text-slate-500 mt-2 font-mono break-all">
              Job ID: {jobId}
            </p>
          </div>
        </div>

        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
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
