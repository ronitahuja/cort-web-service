// API Configuration
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

export const API_ENDPOINTS = {
  GET_PRESIGNED_URL: '/common/presigned_url_to_upload',
  PROCESS_IMAGE: '/api/process_image',
  PROCESS_VIDEO: '/api/process_video',
  GET_JOB_STATUS: (jobId) => `/common/get_job_status/${jobId}`,
  GET_USER_VIDEOS: '/api/user/videos',
  GET_USER_JOBS: '/api/user/jobs',
  GET_ALLOWED_SERVICES: '/api/allowed_services',
};
