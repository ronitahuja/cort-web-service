let API_BASE_URL;
//if env is prod then user prod url else dev url
if (import.meta.env.MODE === 'prod') {
  API_BASE_URL = import.meta.env.VITE_API_BASE_URL_PROD || 'https://api.cort-ai.in';
} else {
  API_BASE_URL = import.meta.env.VITE_API_BASE_URL_DEV || 'http://localhost:9000';
}

// Validate required environment variables
if (!API_BASE_URL) {
  throw new Error('VITE_API_BASE_URL is not defined in environment variables');
}

// Configuration constants
export const CONFIG = {
  API_BASE_URL,
  MAX_IMAGE_SIZE: 50 * 1024 * 1024, // 50MB
  MAX_VIDEO_SIZE: 1 * 1024 * 1024 * 1024, // 1GB
  ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  ALLOWED_VIDEO_TYPES: ['video/mp4', 'video/avi', 'video/mov', 'video/quicktime', 'video/x-msvideo'],
  API_TIMEOUT: 30000, // 30 seconds
  CACHE_DURATION: 5000, // 5 seconds
  MAX_CACHE_SIZE: 100,
  POLL_INTERVAL: 5000, // 5 seconds
  MAX_POLL_ATTEMPTS: 60, // 5 minutes max
};

export const API_ENDPOINTS = {
  GET_PRESIGNED_URL: '/api/common/presigned_url_to_upload',
  PROCESS_IMAGE: '/api/ai/process_image',
  PROCESS_VIDEO: '/api/ai/process_video',
  GET_JOB_STATUS: (jobId) => `/api/common/get_job_status/${jobId}`,
  // to make
  GET_USER_VIDEOS: '/api/user/videos',
  GET_USER_JOBS: '/api/user/jobs',
  GET_ALLOWED_SERVICES: '/api/allowed_services',
  GET_USER_SPECIFIC_SERVICES: '/api/user/services',
};

// Export for backward compatibility
export { API_BASE_URL };
