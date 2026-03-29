import { useState, useCallback, useRef, memo } from "react";
import {
  Upload,
  Image as ImageIcon,
  Video,
  CheckCircle,
  XCircle,
  Loader2,
  FileImage,
  Film,
  Clock,
  Activity,
  AlertTriangle,
} from "lucide-react";
import { apiService } from "../services/api";
import VideoModal from "./VideoModal";
import {
  validateImageFile,
  validateVideoFile,
  validateId,
  formatFileSize,
} from "../utils/validators";
import { CONFIG } from "../config";
import { logger } from "../utils/logger";

const PostEventService = memo(() => {
  const [activeTab, setActiveTab] = useState("image");
  const fileInputRef = useRef(null);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreview, setVideoPreview] = useState(null);

  // Derive current file/preview from active tab
  const selectedFile = activeTab === "image" ? imageFile : videoFile;
  const previewUrl = activeTab === "image" ? imagePreview : videoPreview;
  const setSelectedFile = activeTab === "image" ? setImageFile : setVideoFile;
  const setPreviewUrl = activeTab === "image" ? setImagePreview : setVideoPreview;
  const [userId, setUserId] = useState("");
  const [cameraId, setCameraId] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadPercentage, setUploadPercentage] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [jobId, setJobId] = useState(null);
  const [jobStatus, setJobStatus] = useState(null);
  const [validationErrors, setValidationErrors] = useState({});
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedSegment, setSelectedSegment] = useState(null);
  const [selectedSegmentIndex, setSelectedSegmentIndex] = useState(null);

  const openVideoModal = useCallback((segment, index) => {
    setSelectedSegment(segment);
    setSelectedSegmentIndex(index + 1);
    setModalOpen(true);
  }, []);

  const closeVideoModal = useCallback(() => {
    setModalOpen(false);
  }, []);

  const reopenVideoModal = useCallback(() => {
    setModalOpen(true);
  }, []);

  const resetForm = useCallback(() => {
    setImageFile(null);
    setImagePreview(null);
    setVideoFile(null);
    setVideoPreview(null);
    setResult(null);
    setError(null);
    setJobId(null);
    setJobStatus(null);
    setUploadProgress(null);
    setUploadPercentage(0);
    setValidationErrors({});
  }, []);

  const handleFileSelect = useCallback(
    (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setError(null);
      setResult(null);
      setValidationErrors({});

      const validation =
        activeTab === "image"
          ? validateImageFile(file)
          : validateVideoFile(file);

      if (!validation.isValid) {
        setError(validation.error);
        setValidationErrors({ file: validation.error });
        return;
      }

      setSelectedFile(file);

      if (activeTab === "image") {
        const reader = new FileReader();
        reader.onloadend = () => {
          setPreviewUrl(reader.result);
        };
        reader.onerror = () => {
          logger.error("Failed to read file for preview");
          setError("Failed to load image preview");
        };
        reader.readAsDataURL(file);
      } else {
        setPreviewUrl("video");
      }
    },
    [activeTab],
  );

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      const file = e.dataTransfer?.files?.[0];
      if (file) {
        handleFileSelect({ target: { files: [file] } });
      }
    },
    [handleFileSelect],
  );

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleUpload = useCallback(async () => {
    if (!selectedFile) {
      setError("Please select a file first");
      return;
    }

    const errors = {};

    if (activeTab === "image") {
      const userIdValidation = validateId(userId.trim());
      if (!userIdValidation.isValid) {
        errors.userId = userIdValidation.error;
      }
    } else {
      const cameraIdValidation = validateId(cameraId.trim());
      if (!cameraIdValidation.isValid) {
        errors.cameraId = cameraIdValidation.error;
      }
    }

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      setError("Please fix the validation errors above");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setValidationErrors({});
    setUploadProgress("Getting upload URL...");
    setUploadPercentage(0);

    try {
      const presignedResponse = await apiService.getPresignedUrl();

      if (!presignedResponse.success) {
        throw new Error(presignedResponse.error);
      }

      const { url, key, bucket } = presignedResponse.data;
      logger.info("Got presigned URL for upload");

      setUploadProgress(`Uploading ${selectedFile.name}...`);

      const uploadResponse = await apiService.uploadFileToS3(
        url,
        selectedFile,
        (percentage) => {
          setUploadPercentage(percentage);
        },
      );

      if (!uploadResponse.success) {
        throw new Error(uploadResponse.error);
      }

      logger.info("File uploaded successfully");
      setUploadProgress("Processing...");
      setUploadPercentage(100);

      if (activeTab === "image") {
        const userIdValidation = validateId(userId.trim());
        const processResponse = await apiService.processImage({
          s3_key: key,
          file_name: selectedFile.name,
          user_id: userIdValidation.value,
          s3_bucket: bucket,
        });

        if (processResponse.success) {
          setResult({
            status: "success",
            message:
              processResponse.data.message || "Image processed successfully!",
            data: processResponse.data,
          });
          logger.info("Image processed successfully");
        } else {
          throw new Error(processResponse.error);
        }
        setLoading(false);
      } else {
        const cameraIdValidation = validateId(cameraId.trim());
        const processResponse = await apiService.processVideo({
          s3_key: key,
          file_name: selectedFile.name,
          camera_id: cameraIdValidation.value,
          s3_bucket: bucket,
        });

        if (processResponse.success) {
          const { jobId, status } = processResponse.data;
          setJobId(jobId);
          setJobStatus(status);
          setResult({
            status: "success",
            message: "Video uploaded and processing started!",
            jobId: jobId,
            jobStatus: status,
          });
          logger.info("Video processing started:", jobId);
          setLoading(false);
        } else {
          throw new Error(processResponse.error);
        }
      }
    } catch (err) {
      logger.error("Upload/processing error:", err);
      setError(
        err.message || "An unexpected error occurred. Please try again.",
      );
      setLoading(false);
      setUploadProgress(null);
      setUploadPercentage(0);
    }
  }, [selectedFile, activeTab, userId, cameraId]);

  const switchToImage = useCallback(() => {
    setActiveTab("image");
    setError(null);
    setResult(null);
    setValidationErrors({});
    setUploadProgress(null);
    setUploadPercentage(0);
  }, []);

  const switchToVideo = useCallback(() => {
    setActiveTab("video");
    setError(null);
    setResult(null);
    setValidationErrors({});
    setUploadProgress(null);
    setUploadPercentage(0);
  }, []);

  return (
    <>
      {/* Section Header */}
      <div className="mb-8 animate-fade-in">
        <h2 className="text-2xl font-bold text-white tracking-tight">Post Event Analysis</h2>
        <p className="text-sm text-slate-500 mt-1">Upload images or videos for AI-powered forensic analysis</p>
      </div>

      {/* Tab Selection */}
      <div className="mb-8 flex justify-center animate-fade-in">
        <div className="inline-flex p-1 rounded-xl" style={{ background: 'rgba(15, 23, 42, 0.5)', border: '1px solid rgba(59, 108, 247, 0.08)' }}>
          <button
            onClick={switchToImage}
            disabled={loading}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium text-sm transition-all duration-200 ${activeTab === "image"
                ? "btn-primary"
                : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
              } ${loading ? "opacity-50 cursor-not-allowed" : ""}`}
          >
            <ImageIcon className="w-4 h-4" />
            Image Upload
          </button>
          <button
            onClick={switchToVideo}
            disabled={loading}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium text-sm transition-all duration-200 ${activeTab === "video"
                ? "btn-primary"
                : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
              } ${loading ? "opacity-50 cursor-not-allowed" : ""}`}
          >
            <Video className="w-4 h-4" />
            Video Upload
          </button>
        </div>
      </div>

      {/* Upload Card */}
      <div className="glass-card p-8 max-w-3xl mx-auto animate-slide-up">
        <div className="mb-6">
          <h3 className="text-xl font-bold text-white mb-1.5 tracking-tight">
            {activeTab === "image"
              ? "Upload Image for Processing"
              : "Upload Video for Processing"}
          </h3>
          <p className="text-sm text-slate-500">
            {activeTab === "image"
              ? "Upload an image to search for matching video segments"
              : "Upload a video to process and analyze"}
          </p>
          <p className="text-[11px] text-slate-600 mt-2 font-medium">
            Max size:{" "}
            {activeTab === "image"
              ? `${CONFIG.MAX_IMAGE_SIZE / (1024 * 1024)}MB`
              : `${CONFIG.MAX_VIDEO_SIZE / (1024 * 1024)}MB`}
          </p>
        </div>

        {/* File Upload Area */}
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          className={`rounded-xl p-10 text-center transition-all duration-300 ${selectedFile
              ? ""
              : "hover:border-brand-500/30"
            } ${validationErrors.file ? "border-red-500/30" : ""}`}
          style={{
            border: `2px dashed ${selectedFile
                ? 'rgba(59, 108, 247, 0.3)'
                : validationErrors.file
                  ? 'rgba(239, 68, 68, 0.3)'
                  : 'rgba(59, 108, 247, 0.1)'
              }`,
            background: selectedFile
              ? 'rgba(59, 108, 247, 0.03)'
              : 'rgba(15, 23, 42, 0.3)',
          }}
        >
          {previewUrl && activeTab === "image" ? (
            <div className="space-y-4">
              <img
                src={previewUrl}
                alt="Preview"
                className="max-w-xs max-h-64 mx-auto rounded-lg ring-2 ring-brand-500/30"
              />
              <p className="text-sm text-slate-300 font-medium">{selectedFile.name}</p>
              <p className="text-xs text-slate-500">
                {formatFileSize(selectedFile.size)}
              </p>
              <button
                onClick={() => {
                  setSelectedFile(null);
                  setPreviewUrl(null);
                  setError(null);
                  setResult(null);
                  setValidationErrors({});
                  setTimeout(() => fileInputRef.current?.click(), 0);
                }}
                disabled={loading}
                className="text-brand-400 hover:text-brand-300 text-sm font-medium disabled:opacity-50 transition-colors"
              >
                Change File
              </button>
            </div>
          ) : previewUrl && activeTab === "video" ? (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-4">
                <div className="p-4 rounded-xl" style={{ background: 'rgba(59, 108, 247, 0.08)' }}>
                  <Film className="w-12 h-12 text-brand-400" />
                </div>
                <div>
                  <p className="text-white font-semibold">
                    {selectedFile.name}
                  </p>
                  <p className="text-sm text-slate-500">
                    {formatFileSize(selectedFile.size)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setSelectedFile(null);
                  setPreviewUrl(null);
                  setError(null);
                  setResult(null);
                  setValidationErrors({});
                  setTimeout(() => fileInputRef.current?.click(), 0);
                }}
                disabled={loading}
                className="text-brand-400 hover:text-brand-300 text-sm font-medium disabled:opacity-50 transition-colors"
              >
                Change File
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="w-16 h-16 mx-auto rounded-xl flex items-center justify-center" style={{ background: 'rgba(59, 108, 247, 0.06)', border: '1px solid rgba(59, 108, 247, 0.1)' }}>
                {activeTab === "image" ? (
                  <FileImage className="w-7 h-7 text-slate-500" />
                ) : (
                  <Film className="w-7 h-7 text-slate-500" />
                )}
              </div>
              <div>
                <p className="text-white font-medium mb-1.5">
                  Drop your {activeTab} here or{" "}
                  <label className="cursor-pointer">
                    <span className="text-brand-400 hover:text-brand-300 underline underline-offset-2 transition-colors">
                      browse files
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      accept={
                        activeTab === "image"
                          ? CONFIG.ALLOWED_IMAGE_TYPES.join(",")
                          : CONFIG.ALLOWED_VIDEO_TYPES.join(",")
                      }
                      onChange={handleFileSelect}
                      disabled={loading}
                    />
                  </label>
                </p>
              </div>
              <p className="text-xs text-slate-600 font-medium">
                {activeTab === "image"
                  ? "Supported: JPG, PNG, JPEG, WEBP"
                  : "Supported: MP4, AVI, MOV"}
              </p>
            </div>
          )}
        </div>

        {/* Input Fields */}
        <div className="mt-6 space-y-4">
          {activeTab === "image" ? (
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                User ID <span className="text-brand-400">*</span>
              </label>
              <input
                type="text"
                value={userId}
                onChange={(e) => {
                  setUserId(e.target.value);
                  if (validationErrors.userId) {
                    setValidationErrors((prev) => ({
                      ...prev,
                      userId: undefined,
                    }));
                  }
                }}
                placeholder="Enter user ID"
                disabled={loading}
                className={`input-field ${validationErrors.userId
                    ? "!border-red-500/40 focus:!border-red-500/60"
                    : ""
                  }`}
              />
              {validationErrors.userId && (
                <p className="mt-1.5 text-xs text-red-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3 h-3" />
                  {validationErrors.userId}
                </p>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Camera ID <span className="text-brand-400">*</span>
              </label>
              <input
                type="text"
                value={cameraId}
                onChange={(e) => {
                  setCameraId(e.target.value);
                  if (validationErrors.cameraId) {
                    setValidationErrors((prev) => ({
                      ...prev,
                      cameraId: undefined,
                    }));
                  }
                }}
                placeholder="Enter camera ID"
                disabled={loading}
                className={`input-field ${validationErrors.cameraId
                    ? "!border-red-500/40 focus:!border-red-500/60"
                    : ""
                  }`}
              />
              {validationErrors.cameraId && (
                <p className="mt-1.5 text-xs text-red-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3 h-3" />
                  {validationErrors.cameraId}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Upload Button */}
        <button
          onClick={handleUpload}
          disabled={loading || !selectedFile}
          className={`w-full mt-6 px-6 py-4 rounded-xl font-semibold flex items-center justify-center gap-2.5 transition-all duration-200 ${loading || !selectedFile
              ? "bg-slate-800/50 text-slate-500 cursor-not-allowed"
              : "btn-primary text-white"
            }`}
          style={
            !loading && selectedFile
              ? {}
              : { border: '1px solid rgba(59, 108, 247, 0.06)' }
          }
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>{uploadProgress || "Processing..."}</span>
            </>
          ) : (
            <>
              <Upload className="w-5 h-5" />
              Upload and Process
            </>
          )}
        </button>

        {/* Upload Progress Bar */}
        {loading && uploadPercentage > 0 && uploadPercentage < 100 && (
          <div className="mt-5">
            <div className="flex justify-between text-xs text-slate-400 mb-2">
              <span className="font-medium">Uploading...</span>
              <span className="font-mono text-brand-400">{uploadPercentage}%</span>
            </div>
            <div className="w-full rounded-full h-1.5 overflow-hidden" style={{ background: 'rgba(59, 108, 247, 0.08)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${uploadPercentage}%`,
                  background: 'linear-gradient(90deg, #3b6cf7, #5c92ff)',
                }}
              />
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mt-6 p-4 rounded-xl flex items-start gap-3" style={{ background: 'rgba(239, 68, 68, 0.06)', border: '1px solid rgba(239, 68, 68, 0.15)' }}>
            <XCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-red-400 text-sm">Error</p>
              <p className="text-sm text-red-300/80 mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {/* Success Result */}
        {result && result.status === "success" && (
          <>
            {/* Image Processing Results */}
            {activeTab === "image" && result.data?.videoSegments !== undefined && (
              <div className="mt-6 p-5 rounded-xl" style={{ background: 'rgba(34, 197, 94, 0.06)', border: '1px solid rgba(34, 197, 94, 0.15)' }}>
                <div className="flex items-start gap-3 mb-4">
                  <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold text-green-400 text-sm">Success!</p>
                    <p className="text-sm text-green-300/80 mt-0.5">{result.message}</p>
                  </div>
                </div>
                <div className="mt-4 space-y-3">
                  <h4 className="text-sm font-semibold text-white">
                    Video Segments Found: {result.data.videoSegments.length}
                  </h4>
                  {result.data.videoSegments.length === 0 ? (
                    <div className="p-4 rounded-xl flex items-start gap-3" style={{ background: 'rgba(245, 158, 11, 0.06)', border: '1px solid rgba(245, 158, 11, 0.15)' }}>
                      <AlertTriangle className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-yellow-400 text-sm">No Matches Found</p>
                        <p className="text-sm text-yellow-300/70 mt-0.5">
                          No video segments were found matching this image. The image may not appear in any recorded videos, or the videos may not have been processed yet.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {result.data.videoSegments.map((segment, index) => (
                        <div
                          key={`${segment.startTime}-${index}`}
                          className="p-3.5 rounded-xl transition-all duration-200 hover:border-brand-500/15"
                          style={{ background: 'rgba(15, 23, 42, 0.5)', border: '1px solid rgba(59, 108, 247, 0.06)' }}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-mono font-semibold text-brand-400">
                              Segment {index + 1}
                            </span>
                            <span className="text-xs text-slate-500 font-mono">
                              {(() => { const f = (t) => { const h = Math.floor(t / 3600); const m = Math.floor((t % 3600) / 60); const s = Math.floor(t % 60); return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`; }; return `${f(segment.startTime)} - ${f(segment.endTime)}`; })()}
                            </span>
                          </div>

                          {segment.s3Url && segment.boxes?.length > 0 && (
                            <button
                              onClick={() => openVideoModal(segment, index)}
                              className="w-full mt-2 btn-primary py-2.5 rounded-lg text-sm flex items-center justify-center gap-2 group"
                            >
                              <Video className="w-4 h-4 group-hover:scale-110 transition-transform" />
                              <span>Watch Video with Detections</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Video Processing Results */}
            {activeTab === "video" && jobId && (
              <div className="mt-6 p-5 rounded-xl" style={{ background: 'rgba(34, 197, 94, 0.06)', border: '1px solid rgba(34, 197, 94, 0.15)' }}>
                <div className="flex items-start gap-3 mb-4">
                  <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold text-green-400 text-sm">Video Uploaded Successfully!</p>
                    <p className="text-sm text-green-300/80 mt-0.5">{result.message}</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl" style={{ background: 'rgba(59, 108, 247, 0.06)', border: '1px solid rgba(59, 108, 247, 0.1)' }}>
                    <p className="text-sm text-slate-300">
                      <span className="font-semibold text-brand-400">Job ID:</span>{" "}
                      <span className="font-mono text-brand-300">{jobId}</span>
                    </p>
                    <p className="text-sm text-slate-300 mt-1">
                      <span className="font-semibold text-brand-400">Status:</span>{" "}
                      <span className="text-amber-400 font-semibold">
                        {jobStatus}
                      </span>
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl flex items-start gap-2.5" style={{ background: 'rgba(59, 108, 247, 0.04)', border: '1px solid rgba(59, 108, 247, 0.08)' }}>
                    <Activity className="w-4 h-4 text-brand-400 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-slate-400">
                      Your video is being processed. Check the{" "}
                      <span className="font-semibold text-brand-400">Processing Status</span>{" "}
                      page to monitor progress and view results when complete.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Video Modal */}
      <VideoModal
        isOpen={modalOpen}
        onClose={closeVideoModal}
        onReopen={reopenVideoModal}
        segment={selectedSegment}
        segmentIndex={selectedSegmentIndex}
      />
    </>
  );
});

PostEventService.displayName = "PostEventService";

export default PostEventService;
