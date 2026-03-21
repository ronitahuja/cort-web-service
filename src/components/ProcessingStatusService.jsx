import { useState, useEffect, useCallback, memo, useMemo, useRef } from "react";
import {
  RefreshCw,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader2,
  Film,
  Calendar,
  Activity,
} from "lucide-react";
import { apiService } from "../services/api";
import { CONFIG } from "../config";
import { logger } from "../utils/logger";

const ProcessingStatusService = memo(() => {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const pollingIntervalRef = useRef(null);
  const isMountedRef = useRef(true);

  // Fetch jobs from backend when component mounts
  useEffect(() => {
    isMountedRef.current = true;

    const fetchJobs = async () => {
      setLoading(true);
      setError(null);
      
      try {
        const response = await apiService.getUserJobs({});

        if (isMountedRef.current) {
          if (response.success && response.data?.jobs) {
            setVideos(response.data.jobs);
            logger.info(`Fetched ${response.data.jobs.length} jobs`);
          } else {
            setError(response.error || "Failed to fetch jobs");
          }
        }
      } catch (err) {
        if (isMountedRef.current) {
          logger.error("Failed to fetch jobs:", err);
          setError("Failed to fetch jobs. Please try again.");
        }
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
        }
      }
    };

    fetchJobs();

    return () => {
      isMountedRef.current = false;
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, []);

  // Memoize processing videos (videos that are not in final state)
  const processingVideos = useMemo(() => {
    return videos.filter(
      (video) =>
        video.status !== "PROCESSED" &&
        video.status !== "FAILED"
    );
  }, [videos]);

  // Auto-poll videos that are in processing state
  useEffect(() => {
    // Clear existing interval
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
    }

    if (processingVideos.length === 0) return;

    logger.info(`Starting poll for ${processingVideos.length} processing jobs`);

    pollingIntervalRef.current = setInterval(async () => {
      if (!isMountedRef.current) return;

      // Poll all processing videos
      for (const video of processingVideos) {
        if (!isMountedRef.current) break;

        try {
          const response = await apiService.getJobStatus(video.jobId);
          
          if (isMountedRef.current && response.success) {
            const newStatus = response.data.job_status;
            const updatedAt = new Date().toISOString();
            
            // Update status in local state only if changed
            if (newStatus !== video.status) {
              setVideos(prevVideos =>
                prevVideos.map((v) =>
                  v.jobId === video.jobId
                    ? { ...v, status: newStatus, updatedAt }
                    : v
                )
              );
              logger.info(`Job ${video.jobId} status updated to ${newStatus}`);
            }
          }
        } catch (err) {
          logger.error(`Error polling job ${video.jobId}:`, err);
        }
      }
    }, CONFIG.POLL_INTERVAL);

    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, [processingVideos]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    
    try {
      const response = await apiService.getUserJobs({});
      
      if (response.success && response.data?.jobs) {
        setVideos(response.data.jobs);
        logger.info("Jobs refreshed successfully");
      } else {
        setError(response.error || "Failed to refresh jobs");
      }
    } catch (err) {
      logger.error("Failed to refresh jobs:", err);
      setError("Failed to refresh jobs. Please try again.");
    } finally {
      setTimeout(() => setRefreshing(false), 500);
    }
  }, []);

  const getStatusIcon = useCallback((status) => {
    switch (status) {
      case "PROCESSED":
        return <CheckCircle className="w-5 h-5 text-green-400" />;
      case "FAILED":
        return <XCircle className="w-5 h-5 text-red-400" />;
      case "PROCESSING":
        return <Loader2 className="w-5 h-5 text-yellow-400 animate-spin" />;
      case "PENDING":
        return <Clock className="w-5 h-5 text-blue-400" />;
      default:
        return <AlertCircle className="w-5 h-5 text-slate-400" />;
    }
  }, []);

  const getStatusColor = useCallback((status) => {
    switch (status) {
      case "PROCESSED":
        return "text-green-400 bg-green-400/10 border-green-400/30";
      case "FAILED":
        return "text-red-400 bg-red-400/10 border-red-400/30";
      case "PROCESSING":
        return "text-yellow-400 bg-yellow-400/10 border-yellow-400/30";
      case "PENDING":
        return "text-blue-400 bg-blue-400/10 border-blue-400/30";
      default:
        return "text-slate-400 bg-slate-400/10 border-slate-400/30";
    }
  }, []);

  const formatTimestamp = useCallback((timestamp) => {
    if (!timestamp) return "N/A";
    try {
      const date = new Date(timestamp);
      if (isNaN(date.getTime())) return "N/A";
      return date.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "N/A";
    }
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-2 border-cyan-500 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Processing Status</h2>
          <p className="text-slate-400">
            Monitor all video processing jobs in real-time
          </p>
        </div>
        {videos.length > 0 && (
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors disabled:opacity-50"
            aria-label="Refresh status"
          >
            <RefreshCw
              className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        )}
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

      {/* Status Summary Cards */}
      {videos.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="glass-card p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500/10 rounded-lg">
                <Film className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <p className="text-sm text-slate-400">Total Videos</p>
                <p className="text-2xl font-bold text-white">{videos.length}</p>
              </div>
            </div>
          </div>
          
          <div className="glass-card p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-500/10 rounded-lg">
                <Loader2 className="w-5 h-5 text-yellow-400 animate-spin" />
              </div>
              <div>
                <p className="text-sm text-slate-400">Processing</p>
                <p className="text-2xl font-bold text-white">{processingVideos.length}</p>
              </div>
            </div>
          </div>

          <div className="glass-card p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-500/10 rounded-lg">
                <CheckCircle className="w-5 h-5 text-green-400" />
              </div>
              <div>
                <p className="text-sm text-slate-400">Processed</p>
                <p className="text-2xl font-bold text-white">
                  {videos.filter(v => v.status === "PROCESSED").length}
                </p>
              </div>
            </div>
          </div>

          <div className="glass-card p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-500/10 rounded-lg">
                <XCircle className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <p className="text-sm text-slate-400">Failed</p>
                <p className="text-2xl font-bold text-white">
                  {videos.filter(v => v.status === "FAILED").length}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Videos List */}
      {videos.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <div className="w-20 h-20 mx-auto bg-gradient-to-br from-blue-600 to-cyan-600 rounded-full flex items-center justify-center mb-6">
            <Activity className="w-10 h-10 text-white" />
          </div>
          <h3 className="text-lg font-semibold text-white mb-2">
            No Processing Jobs Yet
          </h3>
          <p className="text-slate-400">
            Upload videos in the Post Event service to track their processing status here
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {videos.map((video) => (
            <VideoStatusCard
              key={video.jobId}
              video={video}
              getStatusIcon={getStatusIcon}
              getStatusColor={getStatusColor}
              formatTimestamp={formatTimestamp}
            />
          ))}
        </div>
      )}
    </div>
  );
});

// Memoized Video Status Card component
const VideoStatusCard = memo(({ video, getStatusIcon, getStatusColor, formatTimestamp }) => {
  const isProcessing = 
    video.status !== "PROCESSED" &&
    video.status !== "FAILED";

  return (
    <div className="glass-card p-6 hover:border-cyan-500/30 transition-colors">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-start gap-4 flex-1">
          <div className="p-3 bg-slate-800 rounded-lg">
            <Film className="w-6 h-6 text-cyan-400" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold text-white mb-1 truncate">
              {video.fileName || "Unknown"}
            </h3>
            <p className="text-sm text-slate-400 font-mono truncate">
              Job ID: {video.jobId}
            </p>
            {video.cameraId && (
              <p className="text-sm text-slate-400 mt-1">
                Camera: {video.cameraId}
              </p>
            )}
          </div>
        </div>

        {/* Status Badge */}
        <div
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${getStatusColor(
            video.status
          )}`}
        >
          {getStatusIcon(video.status)}
          <span className="text-sm font-semibold">{video.status}</span>
        </div>
      </div>

      {/* Video Details */}
      <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-slate-700">
        <div className="flex items-center gap-2 text-sm">
          <Clock className="w-4 h-4 text-slate-400" />
          <span className="text-slate-400">Created:</span>
          <span className="text-white font-medium">
            {formatTimestamp(video.timestamp)}
          </span>
        </div>
        {video.updatedAt && (
          <div className="flex items-center gap-2 text-sm">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span className="text-slate-400">Updated:</span>
            <span className="text-white font-medium">
              {formatTimestamp(video.updatedAt)}
            </span>
          </div>
        )}
      </div>

      {/* Processing Progress */}
      {isProcessing && (
        <div className="mt-4 pt-4 border-t border-slate-700">
          <div className="flex items-center gap-2 text-sm text-slate-400 mb-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Processing in progress...</span>
          </div>
          <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-cyan-500 to-blue-600 rounded-full animate-pulse w-2/3" />
          </div>
        </div>
      )}
    </div>
  );
});

VideoStatusCard.displayName = "VideoStatusCard";
ProcessingStatusService.displayName = "ProcessingStatusService";

export default ProcessingStatusService;
