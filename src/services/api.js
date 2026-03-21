import axios from "axios";
import { CONFIG, API_ENDPOINTS } from "../config";
import { logger } from "../utils/logger";

// Create axios instance with base configuration
const api = axios.create({
  baseURL: CONFIG.API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: CONFIG.API_TIMEOUT,
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Add any auth tokens here if needed
    // const token = localStorage.getItem('auth_token');
    // if (token) {
    //   config.headers.Authorization = `Bearer ${token}`;
    // }
    return config;
  },
  (error) => {
    logger.error("Request interceptor error:", error);
    return Promise.reject(error);
  },
);

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Handle specific error cases
    if (error.code === "ECONNABORTED") {
      logger.error("Request timeout:", error);
      error.message = "Request timeout. Please try again.";
    } else if (error.response) {
      // Server responded with error status
      logger.error("API error response:", {
        status: error.response.status,
        data: error.response.data,
      });

      if (error.response.status === 401) {
        error.message = "Unauthorized. Please log in again.";
        // Handle token refresh or redirect to login
      } else if (error.response.status === 403) {
        error.message = "Access forbidden.";
      } else if (error.response.status === 404) {
        error.message = "Resource not found.";
      } else if (error.response.status >= 500) {
        error.message = "Server error. Please try again later.";
      }
    } else if (error.request) {
      // Request made but no response
      logger.error("No response received:", error);
      error.message = "Network error. Please check your connection.";
    }

    return Promise.reject(error);
  },
);

// Cache implementation with memory management
class APICache {
  constructor(
    maxSize = CONFIG.MAX_CACHE_SIZE,
    duration = CONFIG.CACHE_DURATION,
  ) {
    this.cache = new Map();
    this.maxSize = maxSize;
    this.duration = duration;
    this.accessOrder = [];
  }

  get(key) {
    const cached = this.cache.get(key);
    if (!cached) return null;

    // Check if cache is still valid
    if (Date.now() - cached.timestamp > this.duration) {
      this.delete(key);
      return null;
    }

    // Update access order (LRU)
    this.updateAccessOrder(key);
    return cached.data;
  }

  set(key, data) {
    // Evict oldest if cache is full
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      const oldestKey = this.accessOrder[0];
      this.delete(oldestKey);
    }

    this.cache.set(key, {
      data,
      timestamp: Date.now(),
    });

    this.updateAccessOrder(key);
  }

  delete(key) {
    this.cache.delete(key);
    this.accessOrder = this.accessOrder.filter((k) => k !== key);
  }

  clear() {
    this.cache.clear();
    this.accessOrder = [];
  }

  updateAccessOrder(key) {
    this.accessOrder = this.accessOrder.filter((k) => k !== key);
    this.accessOrder.push(key);
  }

  // Get cache statistics
  getStats() {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      usage: ((this.cache.size / this.maxSize) * 100).toFixed(2) + "%",
    };
  }
}

const cache = new APICache();

// Retry logic for failed requests
const retryRequest = async (fn, maxRetries = 3, delay = 1000) => {
  let lastError;

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      // Don't retry on client errors (4xx) except 429 (rate limit)
      if (
        error.response?.status >= 400 &&
        error.response?.status < 500 &&
        error.response?.status !== 429
      ) {
        throw error;
      }

      // Wait before retrying with exponential backoff
      if (i < maxRetries - 1) {
        const waitTime = delay * Math.pow(2, i);
        logger.warn(
          `Request failed, retrying in ${waitTime}ms... (attempt ${i + 1}/${maxRetries})`,
        );
        await new Promise((resolve) => setTimeout(resolve, waitTime));
      }
    }
  }

  throw lastError;
};

// API Service functions
export const apiService = {
  /**
   * Get presigned URL for file upload
   * @returns {Promise<{success: boolean, data?: object, error?: string}>}
   */
  async getPresignedUrl() {
    try {
      const response = await retryRequest(() =>
        api.get(API_ENDPOINTS.GET_PRESIGNED_URL),
      );

      // Validate response structure
      if (
        !response.data?.url ||
        !response.data?.key ||
        !response.data?.bucket
      ) {
        throw new Error("Invalid presigned URL response format");
      }

      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      logger.error("Failed to get presigned URL:", error);
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.message ||
          "Failed to get upload URL",
      };
    }
  },

  /**
   * Upload file to S3 using presigned URL
   * @param {string} presignedUrl - Presigned URL for upload
   * @param {File} file - File to upload
   * @param {Function} onProgress - Progress callback
   * @returns {Promise<{success: boolean, error?: string}>}
   */
  async uploadFileToS3(presignedUrl, file, onProgress) {
    try {
      if (!presignedUrl || !file) {
        throw new Error("Invalid upload parameters");
      }

      await axios.put(presignedUrl, file, {
        headers: {
          "Content-Type": file.type,
        },
        onUploadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            const percentCompleted = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total,
            );
            onProgress(percentCompleted);
          }
        },
        timeout: 300000, // 5 minutes for upload
      });

      return {
        success: true,
      };
    } catch (error) {
      logger.error("Failed to upload file to S3:", error);
      return {
        success: false,
        error: error.message || "Failed to upload file",
      };
    }
  },

  /**
   * Process image
   * @param {object} payload - Image processing payload
   * @returns {Promise<{success: boolean, data?: object, error?: string}>}
   */
  async processImage(payload) {
    try {
      if (
        !payload?.s3_key ||
        !payload?.file_name ||
        !payload?.user_id ||
        !payload?.s3_bucket
      ) {
        throw new Error("Missing required image processing parameters");
      }

      const response = await retryRequest(() =>
        api.post(API_ENDPOINTS.PROCESS_IMAGE, payload),
      );

      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      logger.error("Failed to process image:", error);
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.message ||
          "Failed to process image",
      };
    }
  },

  /**
   * Process video
   * @param {object} payload - Video processing payload
   * @returns {Promise<{success: boolean, data?: object, error?: string}>}
   */
  async processVideo(payload) {
    try {
      if (
        !payload?.s3_key ||
        !payload?.file_name ||
        !payload?.camera_id ||
        !payload?.s3_bucket
      ) {
        throw new Error("Missing required video processing parameters");
      }

      const response = await retryRequest(() =>
        api.post(API_ENDPOINTS.PROCESS_VIDEO, payload),
      );

      // Validate response has jobId (camelCase from backend)
      if (!response.data?.jobId) {
        throw new Error("Invalid video processing response format");
      }

      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      logger.error("Failed to process video:", error);
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.message ||
          "Failed to process video",
      };
    }
  },

  /**
   * Get job status with caching
   * @param {string} jobId - Job ID to check
   * @returns {Promise<{success: boolean, data?: object, error?: string}>}
   */
  async getJobStatus(jobId) {
    try {
      if (!jobId) {
        throw new Error("Job ID is required");
      }

      const cacheKey = `job_status_${jobId}`;
      const cached = cache.get(cacheKey);

      if (cached) {
        return { success: true, data: cached };
      }

      const response = await api.get(API_ENDPOINTS.GET_JOB_STATUS(jobId));

      // Validate response
      if (!response.data?.job_status) {
        throw new Error("Invalid job status response format");
      }

      cache.set(cacheKey, response.data);

      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      logger.error("Failed to get job status:", error);
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.message ||
          "Failed to get job status",
      };
    }
  },

  /**
   * Get user videos
   * @param {object} payload - Filter parameters
   * @returns {Promise<{success: boolean, data?: object, error?: string}>}
   */
  async getUserVideos(payload = {}) {
    try {
      const response = await retryRequest(() =>
        api.post(API_ENDPOINTS.GET_USER_VIDEOS, payload),
      );

      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      logger.error("Failed to fetch user videos:", error);
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.message ||
          "Failed to fetch user videos",
      };
    }
  },

  /**
   * Get user jobs (processing status)
   * @param {object} payload - Filter parameters
   * @returns {Promise<{success: boolean, data?: object, error?: string}>}
   */
  async getUserJobs(payload = {}) {
    try {
      const response = await retryRequest(() =>
        api.post(API_ENDPOINTS.GET_USER_JOBS, payload),
      );

      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      logger.error("Failed to fetch user jobs:", error);
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.message ||
          "Failed to fetch user jobs",
      };
    }
  },

  /**
   * Get allowed services for the current user
   * @returns {Promise<{success: boolean, data?: object, error?: string}>}
   */
  async getAllowedServices() {
    try {
      const cacheKey = "allowed_services";
      const cached = cache.get(cacheKey);

      if (cached) {
        return { success: true, data: cached };
      }

      const response = await retryRequest(() =>
        api.get(API_ENDPOINTS.GET_ALLOWED_SERVICES),
      );

      cache.set(cacheKey, response.data);

      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      logger.error("Failed to fetch allowed services:", error);
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.message ||
          "Failed to fetch allowed services",
      };
    }
  },

  /**
   * Clear API cache
   */
  clearCache() {
    cache.clear();
    logger.info("API cache cleared");
  },

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return cache.getStats();
  },
};

// Clear cache on tab visibility change
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      // Optionally clear cache when user returns to tab
      // cache.clear();
      logger.info("Tab became visible");
    }
  });
}

// Clear cache on network reconnection
if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    cache.clear();
    logger.info("Network reconnected, cache cleared");
  });
}

export default apiService;
