import axios from "axios";
import { API_BASE_URL, API_ENDPOINTS } from "../config";

// Create axios instance with base configuration
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000, // 30 second timeout
});

// Cache for GET requests
const cache = new Map();
const CACHE_DURATION = 5000; // 5 seconds

// Helper to get from cache
const getCached = (key) => {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data;
  }
  cache.delete(key);
  return null;
};

// Helper to set cache
const setCache = (key, data) => {
  cache.set(key, { data, timestamp: Date.now() });
  // Clear old cache entries
  if (cache.size > 100) {
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
};

// API Service functions
export const apiService = {
  // Get presigned URL for file upload
  async getPresignedUrl() {
    try {
      const response = await api.get(API_ENDPOINTS.GET_PRESIGNED_URL);
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to get upload URL",
      };
    }
  },

  // Upload file to S3 using presigned URL
  async uploadFileToS3(presignedUrl, file, onProgress) {
    try {
      await axios.put(presignedUrl, file, {
        headers: {
          "Content-Type": file.type,
        },
        onUploadProgress: onProgress,
      });
      return {
        success: true,
      };
    } catch {
      return {
        success: false,
        error: "Failed to upload file",
      };
    }
  },

  // Process image
  async processImage(payload) {
    try {
      const response = await api.post(API_ENDPOINTS.PROCESS_IMAGE, payload);
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to process image",
      };
    }
  },

  // Process video
  async processVideo(payload) {
    try {
      const response = await api.post(API_ENDPOINTS.PROCESS_VIDEO, payload);
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to process video",
      };
    }
  },

  // Get job status with caching
  async getJobStatus(jobId) {
    const cacheKey = `job_status_${jobId}`;
    const cached = getCached(cacheKey);
    
    if (cached) {
      return { success: true, data: cached };
    }

    try {
      const response = await api.get(API_ENDPOINTS.GET_JOB_STATUS(jobId));
      setCache(cacheKey, response.data);
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to get job status",
      };
    }
  },

  // Get user videos
  async getUserVideos(payload) {
    // Payload structure (to be defined by backend):
    // {
    //   user_id: string (optional),
    //   camera_id: string (optional),
    //   limit: number (optional),
    //   offset: number (optional)
    // }
    try {
      const response = await api.post(API_ENDPOINTS.GET_USER_VIDEOS, payload || {});
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to fetch user videos",
      };
    }
  },

  // Get user jobs (processing status)
  async getUserJobs(payload) {
    // Payload structure (to be defined by backend):
    // {
    //   user_id: string (optional),
    //   camera_id: string (optional),
    //   status: string (optional) - e.g., "PENDING", "PROCESSING", "PROCESSED", "FAILED"
    //   limit: number (optional),
    //   offset: number (optional)
    // }
    try {
      const response = await api.post(API_ENDPOINTS.GET_USER_JOBS, payload || {});
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to fetch user jobs",
      };
    }
  },

  // Get allowed services for the current user
  async getAllowedServices() {
    try {
      const response = await api.get(API_ENDPOINTS.GET_ALLOWED_SERVICES);
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || "Failed to fetch allowed services",
      };
    }
  },
};

// Clear cache on tab visibility change (when user returns to tab)
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cache.clear();
    }
  });
}
