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

  const processingVideos = useMemo(() => {
    return videos.filter(
      (video) =>
        video.status !== "PROCESSED" &&
        video.status !== "FAILED"
    );
  }, [videos]);

  useEffect(() => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
    }

    if (processingVideos.length === 0) return;

    logger.info(`Starting poll for ${processingVideos.length} processing jobs`);

    pollingIntervalRef.current = setInterval(async () => {
      if (!isMountedRef.current) return;

      for (const video of processingVideos) {
        if (!isMountedRef.current) break;

        try {
          const response = await apiService.getJobStatus(video.jobId);
          
          if (isMountedRef.current && response.success) {
            const newStatus = response.data.job_status;
            const updatedAt = new Date().toISOString();
            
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
        return <CheckCircle className="w-4 h-4 text-emerald-400" />;
      case "FAILED":
        return <XCircle className="w-4 h-4 text-red-400" />;
      case "PROCESSING":
        return <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />;
      case "PENDING":
        return <Clock className="w-4 h-4 text-brand-400" />;
      default:
        return <AlertCircle className="w-4 h-4 text-slate-400" />;
    }
  }, []);

  const getStatusStyle = useCallback((status) => {
    switch (status) {
      case "PROCESSED":
        return { color: '#34d399', background: 'rgba(34, 197, 94, 0.06)', border: '1px solid rgba(34, 197, 94, 0.15)' };
      case "FAILED":
        return { color: '#f87171', background: 'rgba(239, 68, 68, 0.06)', border: '1px solid rgba(239, 68, 68, 0.15)' };
      case "PROCESSING":
        return { color: '#fbbf24', background: 'rgba(245, 158, 11, 0.06)', border: '1px solid rgba(245, 158, 11, 0.15)' };
      case "PENDING":
        return { color: '#60a5fa', background: 'rgba(59, 108, 247, 0.06)', border: '1px solid rgba(59, 108, 247, 0.15)' };
      default:
        return { color: '#94a3b8', background: 'rgba(148, 163, 184, 0.06)', border: '1px solid rgba(148, 163, 184, 0.15)' };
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
        <div className="relative">
          <div className="w-12 h-12 rounded-full border-2 border-brand-500/20 border-t-brand-500 animate-spin"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Processing Status</h2>
          <p className="text-sm text-slate-500 mt-1">
            Monitor all video processing jobs in real-time
          </p>
        </div>
        {videos.length > 0 && (
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-white transition-all disabled:opacity-50"
            style={{ background: 'rgba(59, 108, 247, 0.06)', border: '1px solid rgba(59, 108, 247, 0.1)' }}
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
        <div className="p-4 rounded-xl flex items-start gap-3" style={{ background: 'rgba(239, 68, 68, 0.06)', border: '1px solid rgba(239, 68, 68, 0.15)' }}>
          <XCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-red-400 text-sm">Error</p>
            <p className="text-sm text-red-300/80 mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Status Summary Cards */}
      {videos.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {[
            { label: "Total Videos", count: videos.length, icon: Film, color: "brand" },
            { label: "Processing", count: processingVideos.length, icon: Loader2, color: "amber", spinning: true },
            { label: "Processed", count: videos.filter(v => v.status === "PROCESSED").length, icon: CheckCircle, color: "emerald" },
            { label: "Failed", count: videos.filter(v => v.status === "FAILED").length, icon: XCircle, color: "red" },
          ].map((card) => {
            const Icon = card.icon;
            const colorMap = {
              brand: { bg: 'rgba(59, 108, 247, 0.06)', iconColor: 'text-brand-400' },
              amber: { bg: 'rgba(245, 158, 11, 0.06)', iconColor: 'text-amber-400' },
              emerald: { bg: 'rgba(34, 197, 94, 0.06)', iconColor: 'text-emerald-400' },
              red: { bg: 'rgba(239, 68, 68, 0.06)', iconColor: 'text-red-400' },
            };
            const c = colorMap[card.color];
            return (
              <div key={card.label} className="glass-card p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg" style={{ background: c.bg }}>
                    <Icon className={`w-4.5 h-4.5 ${c.iconColor} ${card.spinning ? 'animate-spin' : ''}`} />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 font-medium">{card.label}</p>
                    <p className="text-xl font-bold text-white">{card.count}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Videos List */}
      {videos.length === 0 ? (
        <div className="glass-card p-14 text-center">
          <div className="w-16 h-16 mx-auto rounded-xl flex items-center justify-center mb-5" style={{ background: 'linear-gradient(135deg, rgba(59, 108, 247, 0.15), rgba(37, 80, 237, 0.1))', border: '1px solid rgba(59, 108, 247, 0.15)' }}>
            <Activity className="w-8 h-8 text-brand-400" />
          </div>
          <h3 className="text-lg font-semibold text-white mb-2">
            No Processing Jobs Yet
          </h3>
          <p className="text-sm text-slate-500">
            Upload videos in the Post Event service to track their processing status here
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {videos.map((video) => (
            <VideoStatusCard
              key={video.jobId}
              video={video}
              getStatusIcon={getStatusIcon}
              getStatusStyle={getStatusStyle}
              formatTimestamp={formatTimestamp}
            />
          ))}
        </div>
      )}
    </div>
  );
});

// Memoized Video Status Card
const VideoStatusCard = memo(({ video, getStatusIcon, getStatusStyle, formatTimestamp }) => {
  const isProcessing = 
    video.status !== "PROCESSED" &&
    video.status !== "FAILED";

  const statusStyle = getStatusStyle(video.status);

  return (
    <div className="glass-card p-5 transition-all duration-200">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-start gap-3.5 flex-1">
          <div className="p-2.5 rounded-xl" style={{ background: 'rgba(59, 108, 247, 0.06)', border: '1px solid rgba(59, 108, 247, 0.08)' }}>
            <Film className="w-5 h-5 text-brand-400" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-semibold text-white mb-0.5 truncate">
              {video.fileName || "Unknown"}
            </h3>
            <p className="text-xs text-slate-500 font-mono truncate">
              Job ID: {video.jobId}
            </p>
            {video.cameraId && (
              <p className="text-xs text-slate-500 mt-0.5">
                Camera: {video.cameraId}
              </p>
            )}
          </div>
        </div>

        {/* Status Badge */}
        <div
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
          style={statusStyle}
        >
          {getStatusIcon(video.status)}
          <span>{video.status}</span>
        </div>
      </div>

      {/* Video Details */}
      <div className="grid grid-cols-2 gap-4 mt-3 pt-3 divider">
        <div className="flex items-center gap-2 text-xs">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          <span className="text-slate-500">Created:</span>
          <span className="text-slate-300 font-medium">
            {formatTimestamp(video.timestamp)}
          </span>
        </div>
        {video.updatedAt && (
          <div className="flex items-center gap-2 text-xs">
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-500">Updated:</span>
            <span className="text-slate-300 font-medium">
              {formatTimestamp(video.updatedAt)}
            </span>
          </div>
        )}
      </div>

      {/* Processing Progress */}
      {isProcessing && (
        <div className="mt-3 pt-3 divider">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-400" />
            <span>Processing in progress...</span>
          </div>
          <div className="w-full rounded-full h-1 overflow-hidden" style={{ background: 'rgba(59, 108, 247, 0.08)' }}>
            <div
              className="h-full rounded-full animate-pulse w-2/3"
              style={{ background: 'linear-gradient(90deg, #3b6cf7, #5c92ff)' }}
            />
          </div>
        </div>
      )}
    </div>
  );
});

VideoStatusCard.displayName = "VideoStatusCard";
ProcessingStatusService.displayName = "ProcessingStatusService";

export default ProcessingStatusService;
