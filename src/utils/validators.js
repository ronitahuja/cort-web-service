// Input validation utilities
import { CONFIG } from '../config';

/**
 * Validate file type
 * @param {File} file - File to validate
 * @param {string[]} allowedTypes - Array of allowed MIME types
 * @returns {object} - { isValid: boolean, error: string }
 */
export const validateFileType = (file, allowedTypes) => {
  if (!file) {
    return { isValid: false, error: 'No file provided' };
  }

  if (!allowedTypes.includes(file.type)) {
    return {
      isValid: false,
      error: `Invalid file type. Allowed types: ${allowedTypes.join(', ')}`,
    };
  }

  return { isValid: true };
};

/**
 * Validate file size
 * @param {File} file - File to validate
 * @param {number} maxSize - Maximum file size in bytes
 * @returns {object} - { isValid: boolean, error: string }
 */
export const validateFileSize = (file, maxSize) => {
  if (!file) {
    return { isValid: false, error: 'No file provided' };
  }

  if (file.size > maxSize) {
    const maxSizeMB = (maxSize / (1024 * 1024)).toFixed(0);
    return {
      isValid: false,
      error: `File size exceeds ${maxSizeMB}MB limit`,
    };
  }

  return { isValid: true };
};

/**
 * Validate image file
 * @param {File} file - Image file to validate
 * @returns {object} - { isValid: boolean, error: string }
 */
export const validateImageFile = (file) => {
  const typeValidation = validateFileType(file, CONFIG.ALLOWED_IMAGE_TYPES);
  if (!typeValidation.isValid) {
    return typeValidation;
  }

  return validateFileSize(file, CONFIG.MAX_IMAGE_SIZE);
};

/**
 * Validate video file
 * @param {File} file - Video file to validate
 * @returns {object} - { isValid: boolean, error: string }
 */
export const validateVideoFile = (file) => {
  const typeValidation = validateFileType(file, CONFIG.ALLOWED_VIDEO_TYPES);
  if (!typeValidation.isValid) {
    return typeValidation;
  }

  return validateFileSize(file, CONFIG.MAX_VIDEO_SIZE);
};

/**
 * Sanitize string input (remove potentially harmful characters)
 * @param {string} input - Input string to sanitize
 * @returns {string} - Sanitized string
 */
export const sanitizeInput = (input) => {
  if (typeof input !== 'string') {
    return '';
  }

  // Remove HTML tags and script tags
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .trim();
};

/**
 * Validate ID format (alphanumeric with hyphens and underscores)
 * @param {string} id - ID to validate
 * @returns {object} - { isValid: boolean, error: string }
 */
export const validateId = (id) => {
  if (!id || typeof id !== 'string') {
    return { isValid: false, error: 'ID is required' };
  }

  const sanitized = sanitizeInput(id);
  
  if (sanitized.length === 0) {
    return { isValid: false, error: 'ID cannot be empty' };
  }

  if (sanitized.length > 100) {
    return { isValid: false, error: 'ID is too long (max 100 characters)' };
  }

  // Allow alphanumeric, hyphens, underscores, and dots
  if (!/^[a-zA-Z0-9-_.]+$/.test(sanitized)) {
    return {
      isValid: false,
      error: 'ID can only contain letters, numbers, hyphens, underscores, and dots',
    };
  }

  return { isValid: true, value: sanitized };
};

/**
 * Format file size to human readable format
 * @param {number} bytes - File size in bytes
 * @returns {string} - Formatted file size
 */
export const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
};
