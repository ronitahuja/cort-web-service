import { useState } from "react";
import {
  Upload,
  Image as ImageIcon,
  Video,
  CheckCircle,
  XCircle,
  Loader2,
  AlertCircle,
  FileImage,
  Film,
  Clock,
  Activity,
} from "lucide-react";
import { apiService } from "./services/api";

function App() {
  const [activeTab, setActiveTab] = useState("image");
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [userId, setUserId] = useState("");
  const [cameraId, setCameraId] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [jobId, setJobId] = useState(null);
  const [jobStatus, setJobStatus] = useState(null);

  // Reset form
  const resetForm = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setResult(null);
    setError(null);
    setJobId(null);
    setJobStatus(null);
    setUploadProgress(null);
  };

  // Handle file selection
  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");

    if (activeTab === "image" && !isImage) {
      setError("Please select an image file");
      return;
    }
    if (activeTab === "video" && !isVideo) {
      setError("Please select a video file");
      return;
    }

    setSelectedFile(file);
    setError(null);
    setResult(null);

    // Create preview URL
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreviewUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Handle drag and drop
  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const file = e.dataTransfer.files[0];
    if (file) {
      const event = { target: { files: [file] } };
      handleFileSelect(event);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  // Poll job status for video processing
  const pollJobStatus = async (jobId) => {
    const maxAttempts = 60; // 5 minutes max (every 5 seconds)
    let attempts = 0;

    const poll = async () => {
      if (attempts >= maxAttempts) {
        setError("Processing timeout. Please try again.");
        setLoading(false);
        return;
      }

      const statusResponse = await apiService.getJobStatus(jobId);

      if (statusResponse.success) {
        const status = statusResponse.data.job_status;
        setJobStatus(status);

        if (status === "PROCESSED") {
          setResult({
            status: "success",
            message: "Video processed successfully!",
            jobId: jobId,
            jobStatus: status,
          });
          setLoading(false);
        } else if (status === "FAILED") {
          setError("Video processing failed. Please try again.");
          setLoading(false);
        } else {
          // Still processing, poll again after 5 seconds
          attempts++;
          setTimeout(poll, 5000);
        }
      } else {
        setError(statusResponse.error);
        setLoading(false);
      }
    };

    poll();
  };

  // Handle upload and processing
  const handleUpload = async () => {
    if (!selectedFile) {
      setError("Please select a file first");
      return;
    }

    if (activeTab === "image" && !userId.trim()) {
      setError("Please enter User ID");
      return;
    }

    if (activeTab === "video" && !cameraId.trim()) {
      setError("Please enter Camera ID");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setUploadProgress("Getting upload URL...");

    try {
      // Step 1: Get presigned URL
      const presignedResponse = await apiService.getPresignedUrl();

      if (!presignedResponse.success) {
        setError(presignedResponse.error);
        setLoading(false);
        return;
      }

      const { url, key, bucket } = presignedResponse.data;
      setUploadProgress("Uploading file...");

      // Step 2: Upload file to S3
      const uploadResponse = await apiService.uploadFileToS3(url, selectedFile);

      if (!uploadResponse.success) {
        setError(uploadResponse.error);
        setLoading(false);
        return;
      }

      setUploadProgress("Processing...");

      // Step 3: Process based on file type
      if (activeTab === "image") {
        // Process image
        const processResponse = await apiService.processImage({
          s3_key: key,
          file_name: selectedFile.name,
          user_id: userId,
          s3_bucket: bucket,
        });

        if (processResponse.success) {
          setResult({
            status: "success",
            message: processResponse.data.message,
            data: processResponse.data,
          });
        } else {
          setError(processResponse.error);
        }
        setLoading(false);
      } else {
        // Process video
        const processResponse = await apiService.processVideo({
          s3_key: key,
          file_name: selectedFile.name,
          camera_id: cameraId,
          s3_bucket: bucket,
        });

        if (processResponse.success) {
          const { job_id, status } = processResponse.data;
          setJobId(job_id);
          setJobStatus(status);
          setUploadProgress(`Processing video... (Job ID: ${job_id})`);

          // Start polling for job status
          pollJobStatus(job_id);
        } else {
          setError(processResponse.error);
          setLoading(false);
        }
      }
    } catch (err) {
      setError("An unexpected error occurred");
      setLoading(false);
      console.error(err);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      {/* Animated background orbs */}
      <div className="fixed top-0 left-1/4 w-96 h-96 bg-blue-500/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob" />
      <div className="fixed top-0 right-1/4 w-96 h-96 bg-purple-500/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-2000" />
      <div className="fixed bottom-0 left-1/3 w-96 h-96 bg-cyan-500/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-4000" />

      {/* Header */}
      <header className="relative z-10 border-b border-white/10 bg-slate-900/50 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/logo.jpeg"
              alt="CORT-ai Logo"
              className="w-10 h-10 rounded-lg object-cover"
            />
            <div>
              <h1 className="text-2xl font-bold text-white">CORT-ai</h1>
              <p className="text-xs text-slate-400">Web Service Portal</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span>System Online</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-7xl mx-auto px-6 py-12">
        {/* Tab Selection */}
        <div className="mb-8 flex justify-center">
          <div className="inline-flex bg-slate-900/50 backdrop-blur-sm border border-white/10 rounded-lg p-1">
            <button
              onClick={() => {
                setActiveTab("image");
                resetForm();
              }}
              className={`flex items-center gap-2 px-6 py-3 rounded-lg font-semibold transition-all duration-300 ${
                activeTab === "image"
                  ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg"
                  : "text-cyan-500 hover:text-white"
              }`}
            >
              <ImageIcon className="w-5 h-5" />
              Image Upload
            </button>
            <button
              onClick={() => {
                setActiveTab("video");
                resetForm();
              }}
              className={`flex items-center gap-2 px-6 py-3 rounded-lg font-semibold transition-all duration-300 ${
                activeTab === "video"
                  ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg"
                  : "text-cyan-500 hover:text-white"
              }`}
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
          </div>

          {/* File Upload Area */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            className={`border-2 border-dashed rounded-xl p-12 text-center transition-all duration-300 ${
              selectedFile
                ? "border-cyan-500 bg-cyan-500/5"
                : "border-slate-700 hover:border-cyan-500/50 bg-slate-900/30"
            }`}
          >
            {previewUrl && activeTab === "image" ? (
              <div className="space-y-4">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="max-w-xs max-h-64 mx-auto rounded-lg border-2 border-cyan-500/50"
                />
                <p className="text-sm text-slate-400">{selectedFile.name}</p>
                <button
                  onClick={resetForm}
                  className="text-cyan-400 hover:text-cyan-300 text-sm underline"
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
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                </div>
                <button
                  onClick={resetForm}
                  className="text-cyan-400 hover:text-cyan-300 text-sm underline"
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
                    Drop your {activeTab} here or
                  </p>
                  <label className="cursor-pointer">
                    <span className="text-cyan-400 hover:text-cyan-300 underline">
                      browse files
                    </span>
                    <input
                      type="file"
                      className="hidden"
                      accept={activeTab === "image" ? "image/*" : "video/*"}
                      onChange={handleFileSelect}
                    />
                  </label>
                </div>
                <p className="text-sm text-slate-500">
                  {activeTab === "image"
                    ? "Supported formats: JPG, PNG, JPEG"
                    : "Supported formats: MP4, AVI, MOV"}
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
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="Enter user ID"
                  className="w-full px-4 py-3 bg-slate-900/50 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-colors"
                />
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Camera ID *
                </label>
                <input
                  type="text"
                  value={cameraId}
                  onChange={(e) => setCameraId(e.target.value)}
                  placeholder="Enter camera ID"
                  className="w-full px-4 py-3 bg-slate-900/50 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-colors"
                />
              </div>
            )}
          </div>

          {/* Upload Button */}
          <button
            onClick={handleUpload}
            disabled={loading || !selectedFile}
            className={`w-full mt-6 px-6 py-4 rounded-lg font-semibold flex items-center justify-center gap-2 transition-all duration-300 ${
              loading || !selectedFile
                ? "bg-slate-700 text-slate-500 cursor-not-allowed"
                : "bg-gradient-to-r from-blue-600 to-cyan-600 text-white hover:shadow-xl hover:scale-[1.02]"
            }`}
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                {uploadProgress || "Processing..."}
              </>
            ) : (
              <>
                <Upload className="w-5 h-5" />
                Upload and Process
              </>
            )}
          </button>

          {/* Job Status Display for Video */}
          {activeTab === "video" && jobId && (
            <div className="mt-6 p-4 bg-slate-900/50 border border-slate-700 rounded-lg">
              <div className="flex items-center gap-3 mb-2">
                <Clock className="w-5 h-5 text-cyan-400" />
                <h3 className="font-semibold text-white">Processing Status</h3>
              </div>
              <div className="space-y-2 text-sm">
                <p className="text-slate-400">
                  Job ID:{" "}
                  <span className="text-cyan-400 font-mono">{jobId}</span>
                </p>
                <p className="text-slate-400">
                  Status:{" "}
                  <span
                    className={`font-semibold ${
                      jobStatus === "COMPLETED"
                        ? "text-green-400"
                        : jobStatus === "FAILED"
                          ? "text-red-400"
                          : "text-yellow-400"
                    }`}
                  >
                    {jobStatus}
                  </span>
                </p>
                {jobStatus !== "COMPLETED" && jobStatus !== "FAILED" && (
                  <div className="flex items-center gap-2 text-slate-400">
                    <Activity className="w-4 h-4 animate-pulse" />
                    <span>Processing in progress...</span>
                  </div>
                )}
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
            <div className="mt-6 p-4 bg-green-500/10 border border-green-500/50 rounded-lg">
              <div className="flex items-start gap-3 mb-4">
                <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold text-green-400">Success!</p>
                  <p className="text-sm text-green-300">{result.message}</p>
                </div>
              </div>

              {/* Image Processing Results */}
              {activeTab === "image" && result.data?.video_segments && (
                <div className="mt-4 space-y-3">
                  <h4 className="text-sm font-semibold text-white">
                    Video Segments Found: {result.data.video_segments.length}
                  </h4>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {result.data.video_segments.map((segment, index) => (
                      <div
                        key={index}
                        className="p-3 bg-slate-900/50 border border-slate-700 rounded-lg"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-mono text-cyan-400">
                            Segment {index + 1}
                          </span>
                          <span className="text-xs text-slate-400">
                            {segment.startTime.toFixed(2)}s -{" "}
                            {segment.endTime.toFixed(2)}s
                          </span>
                        </div>
                        {segment.s3Url && (
                          <a
                            href={segment.s3Url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-cyan-400 hover:text-cyan-300 underline flex items-center gap-1"
                          >
                            <Video className="w-3 h-3" />
                            View Video Segment
                          </a>
                        )}
                        {segment.coordinates &&
                          segment.coordinates.length > 0 && (
                            <p className="text-xs text-slate-400 mt-2">
                              Coordinates: {segment.coordinates.length} frames
                              tracked
                            </p>
                          )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Video Processing Results */}
              {activeTab === "video" && jobId && (
                <div className="mt-4">
                  <p className="text-sm text-slate-300">
                    Job ID:{" "}
                    <span className="font-mono text-cyan-400">{jobId}</span>
                  </p>
                  <p className="text-sm text-slate-300 mt-1">
                    Status:{" "}
                    <span className="text-green-400 font-semibold">
                      {jobStatus}
                    </span>
                  </p>
                </div>
              )}
            </div>
          )}

          {/* API Info */}
          <div className="mt-8 pt-6 border-t border-slate-800">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-cyan-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-slate-400 space-y-1">
                <p className="font-semibold text-slate-300">API Workflow:</p>
                <p>1. Request presigned URL from backend</p>
                <p>2. Upload file directly to S3 storage</p>
                <p>3. Trigger {activeTab} processing on backend</p>
                {activeTab === "video" && (
                  <p>4. Poll job status until completion</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Info */}
        <div className="mt-8 text-center text-sm text-slate-500">
          <p>CORT-ai Web Service • Secure File Processing</p>
        </div>
      </main>
    </div>
  );
}

export default App;
