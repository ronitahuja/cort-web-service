import { useState, useEffect, useCallback, memo, useMemo } from "react";
import {
  RefreshCw,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader2,
  Film,
  Calendar,
} from "lucide-react";
import { apiService } from "../services/api";

const JobsTab = memo(({ jobs, onJobUpdate }) => {
  const [refreshing, setRefreshing] = useState(false);
  const [pollingJobs, setPollingJobs] = useState(new Set());

  // Memoize processing jobs
  const processingJobs = useMemo(() => {
    return jobs.filter(
      (job) =>
        job.status !== "PROCESSED" &&
        job.status !== "FAILED"
    );
  }, [jobs]);

  // Auto-poll jobs that are in processing state
  useEffect(() => {
    if (processingJobs.length === 0) return;

    const pollInterval = setInterval(async () => {
      for (const job of processingJobs) {
        if (!pollingJobs.has(job.jobId)) {
          setPollingJobs((prev) => new Set(prev).add(job.jobId));
          try {
            const response = await apiService.getJobStatus(job.jobId);
            if (response.success) {
              onJobUpdate(job.jobId, response.data.job_status);
            }
          } finally {
            setPollingJobs((prev) => {
              const newSet = new Set(prev);
              newSet.delete(job.jobId);
              return newSet;
            });
          }
        }
      }
    }, 5000); // Poll every 5 seconds

    return () => clearInterval(pollInterval);
  }, [processingJobs, onJobUpdate, pollingJobs]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    // Refresh all non-completed jobs
    const refreshPromises = processingJobs.map(async (job) => {
      try {
        const response = await apiService.getJobStatus(job.jobId);
        if (response.success) {
          onJobUpdate(job.jobId, response.data.job_status);
        }
      } catch {
        // Silently fail for individual job refresh
      }
    });
    
    await Promise.all(refreshPromises);
    setTimeout(() => setRefreshing(false), 500);
  }, [processingJobs, onJobUpdate]);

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
    const date = new Date(timestamp);
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Jobs</h2>
          <p className="text-slate-400">
            Track and monitor all your processing jobs
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors disabled:opacity-50"
          aria-label="Refresh jobs"
        >
          <RefreshCw
            className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>

      {/* Jobs List */}
      {jobs.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <div className="w-20 h-20 mx-auto bg-slate-800 rounded-full flex items-center justify-center mb-4">
            <Film className="w-10 h-10 text-slate-500" />
          </div>
          <h3 className="text-lg font-semibold text-white mb-2">
            No Jobs Yet
          </h3>
          <p className="text-slate-400">
            Your processing jobs will appear here once you upload videos
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => (
            <JobCard
              key={job.jobId}
              job={job}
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

// Memoized Job Card component
const JobCard = memo(({ job, getStatusIcon, getStatusColor, formatTimestamp }) => {
  const isProcessing = 
    job.status !== "PROCESSED" &&
    job.status !== "FAILED";

  return (
    <div className="glass-card p-6 hover:border-cyan-500/30 transition-colors">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-start gap-4 flex-1">
          <div className="p-3 bg-slate-800 rounded-lg">
            <Film className="w-6 h-6 text-cyan-400" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-white mb-1">
              {job.fileName}
            </h3>
            <p className="text-sm text-slate-400 font-mono">
              Job ID: {job.jobId}
            </p>
            {job.cameraId && (
              <p className="text-sm text-slate-400 mt-1">
                Camera: {job.cameraId}
              </p>
            )}
          </div>
        </div>

        {/* Status Badge */}
        <div
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${getStatusColor(
            job.status
          )}`}
        >
          {getStatusIcon(job.status)}
          <span className="text-sm font-semibold">{job.status}</span>
        </div>
      </div>

      {/* Job Details */}
      <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-slate-700">
        <div className="flex items-center gap-2 text-sm">
          <Clock className="w-4 h-4 text-slate-400" />
          <span className="text-slate-400">Created:</span>
          <span className="text-white font-medium">
            {formatTimestamp(job.timestamp)}
          </span>
        </div>
        {job.updatedAt && (
          <div className="flex items-center gap-2 text-sm">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span className="text-slate-400">Updated:</span>
            <span className="text-white font-medium">
              {formatTimestamp(job.updatedAt)}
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

JobCard.displayName = "JobCard";
JobsTab.displayName = "JobsTab";

export default JobsTab;
