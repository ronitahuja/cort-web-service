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
    // Don't clear segment data — PiP may still be using the video element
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

      // Validate file type and size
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

      // Generate preview for images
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

    // Validate inputs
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
      // Step 1: Get presigned URL
      const presignedResponse = await apiService.getPresignedUrl();

      if (!presignedResponse.success) {
        throw new Error(presignedResponse.error);
      }

      const { url, key, bucket } = presignedResponse.data;
      logger.info("Got presigned URL for upload");

      // Step 2: Upload file to S3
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

      // Step 3: Process the uploaded file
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
  }, []);

  const switchToVideo = useCallback(() => {
    setActiveTab("video");
  }, []);

  return (
    <>
      {/* Tab Selection */}
      <div className="mb-8 flex justify-center">
        <div className="inline-flex bg-slate-900/50 backdrop-blur-sm border border-white/10 rounded-lg p-1">
          <button
            onClick={switchToImage}
            disabled={loading}
            className={`flex items-center gap-2 px-6 py-3 rounded-lg font-semibold transition-all duration-300 ${activeTab === "image"
                ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg"
                : "text-cyan-500 hover:text-white"
              } ${loading ? "opacity-50 cursor-not-allowed" : ""}`}
          >
            <ImageIcon className="w-5 h-5" />
            Image Upload
          </button>
          <button
            onClick={switchToVideo}
            disabled={loading}
            className={`flex items-center gap-2 px-6 py-3 rounded-lg font-semibold transition-all duration-300 ${activeTab === "video"
                ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg"
                : "text-cyan-500 hover:text-white"
              } ${loading ? "opacity-50 cursor-not-allowed" : ""}`}
          >
            <Video className="w-5 h-5" />
            Video Upload
          </button>
        </div>
      </div>

      {/* Upload Card */}
      <div className="glass-card p-8 max-w-3xl mx-auto">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-white mb-2">
            {activeTab === "image"
              ? "Upload Image for Processing"
              : "Upload Video for Processing"}
          </h2>
          <p className="text-slate-400">
            {activeTab === "image"
              ? "Upload an image to search for matching video segments"
              : "Upload a video to process and analyze"}
          </p>
          <p className="text-xs text-slate-500 mt-2">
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
          className={`border-2 border-dashed rounded-xl p-12 text-center transition-all duration-300 ${selectedFile
              ? "border-cyan-500 bg-cyan-500/5"
              : "border-slate-700 hover:border-cyan-500/50 bg-slate-900/30"
            } ${validationErrors.file ? "border-red-500/50" : ""}`}
        >
          {previewUrl && activeTab === "image" ? (
            <div className="space-y-4">
              <img
                src={previewUrl}
                alt="Preview"
                className="max-w-xs max-h-64 mx-auto rounded-lg border-2 border-cyan-500/50"
              />
              <p className="text-sm text-slate-400">{selectedFile.name}</p>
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
                  // Open file explorer immediately
                  setTimeout(() => fileInputRef.current?.click(), 0);
                }}
                disabled={loading}
                className="text-cyan-400 hover:text-cyan-300 text-sm underline disabled:opacity-50"
              >
                Change File
              </button>
            </div>
          ) : previewUrl && activeTab === "video" ? (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-4">
                <Film className="w-16 h-16 text-cyan-500" />
                <div>
                  <p className="text-white font-semibold">
                    {selectedFile.name}
                  </p>
                  <p className="text-sm text-slate-400">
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
                className="text-cyan-400 hover:text-cyan-300 text-sm underline disabled:opacity-50"
              >
                Change File
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="w-20 h-20 mx-auto bg-slate-800 rounded-full flex items-center justify-center">
                {activeTab === "image" ? (
                  <FileImage className="w-10 h-10 text-slate-500" />
                ) : (
                  <Film className="w-10 h-10 text-slate-500" />
                )}
              </div>
              <div>
                <p className="text-white font-semibold mb-2">
                  Drop your {activeTab} here
                </p>
                <p className="text-white font-semibold mb-2">
                  or
                </p>
                <label className="cursor-pointer">
                  <span className="text-cyan-400 hover:text-cyan-300 underline">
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
              </div>
              <p className="text-sm text-slate-500">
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
                User ID *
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
                className={`w-full px-4 py-3 bg-slate-900/50 border rounded-lg text-white placeholder-slate-500 focus:outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${validationErrors.userId
                    ? "border-red-500 focus:border-red-500"
                    : "border-slate-700 focus:border-cyan-500"
                  }`}
              />
              {validationErrors.userId && (
                <p className="mt-1 text-xs text-red-400 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  {validationErrors.userId}
                </p>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Camera ID *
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
                className={`w-full px-4 py-3 bg-slate-900/50 border rounded-lg text-white placeholder-slate-500 focus:outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${validationErrors.cameraId
                    ? "border-red-500 focus:border-red-500"
                    : "border-slate-700 focus:border-cyan-500"
                  }`}
              />
              {validationErrors.cameraId && (
                <p className="mt-1 text-xs text-red-400 flex items-center gap-1">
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
          className={`w-full mt-6 px-6 py-4 rounded-lg font-semibold flex items-center justify-center gap-2 transition-all duration-300 ${loading || !selectedFile
              ? "bg-slate-700 text-slate-500 cursor-not-allowed"
              : "bg-gradient-to-r from-blue-600 to-cyan-600 text-white hover:shadow-xl hover:scale-[1.02]"
            }`}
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
          <div className="mt-4">
            <div className="flex justify-between text-sm text-slate-400 mb-2">
              <span>Uploading...</span>
              <span>{uploadPercentage}%</span>
            </div>
            <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-blue-600 transition-all duration-300"
                style={{ width: `${uploadPercentage}%` }}
              />
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mt-6 p-4 bg-red-500/10 border border-red-500/50 rounded-lg flex items-start gap-3">
            <XCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-red-400">Error</p>
              <p className="text-sm text-red-300">{error}</p>
            </div>
          </div>
        )}

        {/* Success Result */}
        {result && result.status === "success" && (
          <>
            {/* Image Processing Results */}
            {activeTab === "image" && result.data?.videoSegments !== undefined && (
              <div className="mt-6 p-4 bg-green-500/10 border border-green-500/50 rounded-lg">
                <div className="flex items-start gap-3 mb-4">
                  <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold text-green-400">Success!</p>
                    <p className="text-sm text-green-300">{result.message}</p>
                  </div>
                </div>
                <div className="mt-4 space-y-3">
                  <h4 className="text-sm font-semibold text-white">
                    Video Segments Found: {result.data.videoSegments.length}
                  </h4>
                  {result.data.videoSegments.length === 0 ? (
                    <div className="p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-yellow-400">No Matches Found</p>
                        <p className="text-sm text-yellow-300">
                          No video segments were found matching this image. The image may not appear in any recorded videos, or the videos may not have been processed yet.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {result.data.videoSegments.map((segment, index) => (
                        <div
                          key={`${segment.startTime}-${index}`}
                          className="p-3 bg-slate-900/50 border border-slate-700 rounded-lg"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-mono text-cyan-400">
                              Segment {index + 1}
                            </span>
                            <span className="text-xs text-slate-400">
                              {(() => { const f = (t) => { const h = Math.floor(t / 3600); const m = Math.floor((t % 3600) / 60); const s = Math.floor(t % 60); return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`; }; return `${f(segment.startTime)} - ${f(segment.endTime)}`; })()}
                            </span>
                          </div>
                          {/* {segment.s3Url && (
                            <a
                              href={segment.s3Url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-cyan-400 hover:text-cyan-300 underline flex items-center gap-1"
                            >
                              <Video className="w-3 h-3" />
                              View Video Segment
                            </a>
                          )} */}

                          {segment.s3Url && segment.boxes?.length > 0 && (
                            <button
                              onClick={() => openVideoModal(segment, index)}
                              className="w-full mt-2 px-4 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white rounded-lg font-medium transition-all duration-200 flex items-center justify-center gap-2 group"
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
              <div className="mt-6 p-4 bg-green-500/10 border border-green-500/50 rounded-lg">
                <div className="flex items-start gap-3 mb-4">
                  <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold text-green-400">Video Uploaded Successfully!</p>
                    <p className="text-sm text-green-300">{result.message}</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                    <p className="text-sm text-slate-300">
                      <span className="font-semibold text-blue-400">Job ID:</span>{" "}
                      <span className="font-mono text-cyan-400">{jobId}</span>
                    </p>
                    <p className="text-sm text-slate-300 mt-1">
                      <span className="font-semibold text-blue-400">Status:</span>{" "}
                      <span className="text-yellow-400 font-semibold">
                        {jobStatus}
                      </span>
                    </p>
                  </div>
                  <div className="p-3 bg-cyan-500/10 border border-cyan-500/30 rounded-lg flex items-start gap-2">
                    <Activity className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-cyan-300">
                      Your video is being processed. Check the{" "}
                      <span className="font-semibold text-cyan-400">Processing Status</span>{" "}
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
