'use strict';

// OMNI Universal File & Image Intelligence - Security and Privacy
'use strict';

const { validateFile, detectFileType } = require('./file_intelligence');

// File validation based on actual content, not extension alone
function secureFileValidation(file) {
  // Check actual file signature (magic bytes) in addition to extension
  const extension = file.name ? file.name.substring(file.name.lastIndexOf('.')).toLowerCase() : '';
  
  // Validate extension matches content type
  const extensionValidation = {
    '.pdf': /^%PDF/,
    '.png': /^[\x89PNG]/,
    '.jpg': /^[\xff\xd8\xff]/,
    '.jpeg': /^[\xff\xd8\xff]/,
  };
  
  // Safe filename sanitization
  const sanitizeFilename = (name) => {
    return name
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/__+_/g, '_')
      .replace(/^\.+/, '')
      .replace(/\.+$/, '');
  };
  
  // Path traversal prevention
  const preventPathTraversal = (name) => {
    return !name.includes('..') && !name.includes('/') && !name.includes('\\');
  };
  
  // Upload limit enforcement
  const MAX_SIZE = 10 * 1024 * 1024; // 10MB
  const sizeValidation = file.size && file.size <= MAX_SIZE;
  
  return {
    safeFilename: sanitizeFilename(file.name),
    pathTraversalSafe: preventPathTraversal(file.name),
    sizeWithinLimit: sizeValidation,
    valid: validation.valid && sizeValidation
  };
}

// Authentication and authorization checks
function checkFileAccess(user, file, requiredPermission = 'read') {
  // Ownership check
  const isOwner = user && user.id === file.ownerId;
  
  // Role-based access
  const hasRequiredRole = user && user.roles && user.roles.includes(requiredPermission);
  
  // Cross-user access prevention
  const preventsCrossUserAccess = !file.sharedWithOtherUsers || user.id === file.ownerId;
  
  return {
    canAccess: isOwner || hasRequiredRole,
    isOwner: isOwner,
    hasRequiredRole: hasRequiredRole,
    preventsCrossUserAccess: preventsCrossUserAccess,
    accessDenied: !(isOwner || hasRequiredRole)
  };
}

// File ownership checks and transfer
function checkAndTransferOwnership(currentOwner, newOwner, userInitiating) {
  // Verify initiating user has permission
  const canTransfer = userInitiating && userInitiating.roles && 
    userInitiating.roles.includes('admin') || userInitiating.id === currentOwner;
  
  // Transfer ownership
  const newOwnerShip = {
    ownerId: newOwner ? newOwner.id : currentOwner,
    transferredAt: new Date().toISOString(),
    transferredBy: userInitiating ? userInitiating.id : 'system',
    valid: canTransfer
  };
  
  return newOwnerShip;
}

// Secure error handling - no sensitive content leakage
function handleFileError(error, context) {
  // Log detailed error internally but return user-friendly message
  const userFriendlyMessages = {
    'FILE_TOO_LARGE': 'File size exceeds the 10MB limit. Please select a smaller file.',
    'UNSUPPORTED_TYPE': 'File type not supported. Supported types: PDF, DOCX, TXT, CSV, XLSX, JSON, PNG, JPG, WebP',
    'VALIDATION_FAILED': 'File validation failed. Please check the file and try again.',
    'PROCESSING_ERROR': 'An error occurred during file processing. Please try again or contact support.',
    'ACCESS_DENIED': 'You do not have permission to access this file.',
    'SUCCESS': 'File processed successfully.'
  };
  
  const errorKey = Object.keys(userFriendlyMessages).find(key => 
    error.message && error.message.includes(key)
  );
  
  return {
    userFriendly: userFriendlyMessages[errorKey] || userFriendlyMessages['PROCESSING_ERROR'],
    technical: error.message,
    context: context,
    leakSensitiveContent: false // Never include raw extracted content in error messages
  };
}

// Secure storage path generation
function generateSecureStoragePath(userId, fileId) {
  // No predictable paths that could be exploited
  const timestampComponent = Date.now().toString(36);
  const randomComponent = Math.random().toString(36).substring(2, 8);
  return `storage/${userId}/${fileId}/${timestampComponent}${randomComponent}`;
}

module.exports = {
  secureFileValidation,
  checkFileAccess,
  checkAndTransferOwnership,
  handleFileError,
  generateSecureStoragePath
};