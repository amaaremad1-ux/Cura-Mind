'use strict';

// Image Metadata and basic analysis for OMNI AI
// Extracts metadata, validates format, and provides basic image information

async function extractImage(file) {
  return new Promise(resolve => {
    const reader = new FileReader();
    
    reader.onload = function(e) {
      const img = new Image();
      img.onload = function() {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        
        const metadata = {
          width: img.width,
          height: img.height,
          ratio: img.width / img.height,
          size: file.size,
          type: file.type,
          format: detectImageFormat(file.type)
        };
        
        resolve({
          status: 'metadata_only',
          type: 'image',
          message: 'Image metadata extracted. OCR requires tesseract.js configuration. No clinical interpretation claimed.',
          extraction_scope: 'metadata',
          metadata: metadata,
          capabilities: [
            'Basic image dimension and format detection',
            'File size and type identification',
            'Aspect ratio calculation'
          ],
          limitations: [
            'No clinical findings or medical claims',
            'OCR requires separate tesseract.js library configuration',
            'Image content analysis not performed without configured model',
            'Does not diagnose conditions or interpret medical imagery'
          ]
        });
      };
      img.src = e.target.result;
    };
    
    reader.readAsDataURL(file);
  });
}

function detectImageFormat(fileType) {
  const types = {
    'image/png': 'PNG',
    'image/jpeg': 'JPEG',
    'image/jpg': 'JPEG',
    'image/webp': 'WebP',
    'image/tiff': 'TIFF'
  };
  return types[fileType] || 'Unknown';
}

module.exports = { extractImage, detectImageFormat };