import axios from "axios";
import { API_BASE_URL, API_ENDPOINTS } from "../config";

// Create axios instance with base configuration
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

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
      console.error("Error getting presigned URL:", error);
      return {
        success: false,
        error: error.response?.data?.message || "Failed to get upload URL",
      };
    }
  },

  // Upload file to S3 using presigned URL
  async uploadFileToS3(presignedUrl, file) {
    try {
      await axios.put(presignedUrl, file, {
        headers: {
          "Content-Type": file.type,
        },
      });
      return {
        success: true,
      };
    } catch (error) {
      console.error("Error uploading file to S3:", error);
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
      console.error("Error processing image:", error);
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
      console.error("Error processing video:", error);
      return {
        success: false,
        error: error.response?.data?.message || "Failed to process video",
      };
    }
  },

  // Get job status
  async getJobStatus(jobId) {
    try {
      const response = await api.get(API_ENDPOINTS.GET_JOB_STATUS(jobId));
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      console.error("Error getting job status:", error);
      return {
        success: false,
        error: error.response?.data?.message || "Failed to get job status",
      };
    }
  },
};
