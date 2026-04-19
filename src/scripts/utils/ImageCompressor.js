
const ImageCompressor = (function () {

    const MAX_IMAGE_SIZE_MB = 2;
    const MAX_DOCUMENT_SIZE_MB = 5;
    const MAX_IMAGE_WIDTH = 1920;
    const MAX_IMAGE_HEIGHT = 1080;
    const MIN_IMAGE_WIDTH = 400;
    const MIN_IMAGE_HEIGHT = 300;
    const THUMBNAIL_WIDTH = 100;
    const THUMBNAIL_HEIGHT = 100;
    const COMPRESSION_QUALITY = 0.8;
    const MIN_COMPRESSION_QUALITY = 0.1;

    const SUPPORTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/bmp'];
    const SUPPORTED_DOCUMENT_TYPES = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'text/plain',
        'text/csv',
        'application/rtf'
    ];

    const DOCUMENT_EXTENSIONS = {
        'pdf': 'PDF',
        'doc': 'Word',
        'docx': 'Word',
        'xls': 'Excel',
        'xlsx': 'Excel',
        'ppt': 'PowerPoint',
        'pptx': 'PowerPoint',
        'txt': 'Text',
        'csv': 'CSV',
        'rtf': 'RTF'
    };

    const getLocalStorageUsage = function () {
        let totalSize = 0;
        for (let key in window.localStorage) {
            if (window.localStorage.hasOwnProperty(key)) {
                totalSize += (window.localStorage[key].length + key.length) * 2;
            }
        }
        return totalSize / (1024 * 1024);
    };

    const getFileExtension = function (filename) {
        return filename.slice((filename.lastIndexOf('.') - 1 >>> 0) + 2).toLowerCase();
    };

    const getDocumentTypeLabel = function (file) {
        const ext = getFileExtension(file.name);
        return DOCUMENT_EXTENSIONS[ext] || 'Document';
    };

    const isImageFile = function (file) {
        return SUPPORTED_IMAGE_TYPES.includes(file.type) || 
               /\.(jpe?g|png|gif|webp|bmp)$/i.test(file.name);
    };

    const isDocumentFile = function (file) {
        return SUPPORTED_DOCUMENT_TYPES.includes(file.type) ||
               /\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv|rtf)$/i.test(file.name);
    };

    const fileToBase64 = function (file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    };

    const createImage = function (src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
        });
    };

    const drawImageToCanvas = function (img, maxWidth, maxHeight) {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.floor(width * ratio);
            height = Math.floor(height * ratio);
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        return canvas;
    };

    const compressImage = function (canvas, quality = COMPRESSION_QUALITY) {
        return new Promise((resolve) => {
            canvas.toBlob((blob) => {
                const reader = new FileReader();
                reader.onload = () => resolve({
                    data: reader.result,
                    size: blob.size
                });
                reader.readAsDataURL(blob);
            }, 'image/jpeg', quality);
        });
    };

    const aggressiveCompress = async function (img, maxSizeBytes) {
        let currentMaxWidth = MAX_IMAGE_WIDTH;
        let currentMaxHeight = MAX_IMAGE_HEIGHT;
        let quality = COMPRESSION_QUALITY;

        while (currentMaxWidth >= MIN_IMAGE_WIDTH && currentMaxHeight >= MIN_IMAGE_HEIGHT) {
            const canvas = drawImageToCanvas(img, currentMaxWidth, currentMaxHeight);
            
            while (quality >= MIN_COMPRESSION_QUALITY) {
                const result = await compressImage(canvas, quality);
                
                if (result.size <= maxSizeBytes) {
                    return {
                        ...result,
                        width: canvas.width,
                        height: canvas.height,
                        quality: quality
                    };
                }
                
                quality -= 0.1;
            }

            currentMaxWidth = Math.floor(currentMaxWidth * 0.8);
            currentMaxHeight = Math.floor(currentMaxHeight * 0.8);
            quality = COMPRESSION_QUALITY;
        }

        const finalCanvas = drawImageToCanvas(img, MIN_IMAGE_WIDTH, MIN_IMAGE_HEIGHT);
        const finalResult = await compressImage(finalCanvas, MIN_COMPRESSION_QUALITY);
        
        return {
            ...finalResult,
            width: finalCanvas.width,
            height: finalCanvas.height,
            quality: MIN_COMPRESSION_QUALITY
        };
    };

    const processImage = async function (file) {
        if (!isImageFile(file)) {
            throw new Error('File is not a supported image type');
        }

        const maxSizeBytes = MAX_IMAGE_SIZE_MB * 1024 * 1024;

        const base64 = await fileToBase64(file);
        const img = await createImage(base64);

        const result = await aggressiveCompress(img, maxSizeBytes);

        const thumbnailCanvas = drawImageToCanvas(img, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT);
        const thumbnailResult = await compressImage(thumbnailCanvas, 0.7);

        const compressionRatio = ((1 - result.size / file.size) * 100).toFixed(1);

        return {
            name: file.name,
            type: 'image',
            mimeType: file.type,
            originalSize: file.size,
            compressedSize: result.size,
            compressionRatio: compressionRatio,
            data: result.data,
            thumbnail: thumbnailResult.data,
            width: result.width,
            height: result.height,
            quality: result.quality
        };
    };

    const processDocument = async function (file) {
        if (!isDocumentFile(file)) {
            throw new Error('File is not a supported document type');
        }

        const maxSizeBytes = MAX_DOCUMENT_SIZE_MB * 1024 * 1024;

        if (file.size > maxSizeBytes) {
            throw new Error(`Document is too large. Maximum size is ${MAX_DOCUMENT_SIZE_MB}MB.`);
        }

        const base64 = await fileToBase64(file);
        const docType = getDocumentTypeLabel(file);

        return {
            name: file.name,
            type: 'document',
            documentType: docType,
            mimeType: file.type,
            originalSize: file.size,
            compressedSize: file.size,
            data: base64,
            thumbnail: null
        };
    };

    const processFile = async function (file) {
        if (isImageFile(file)) {
            return await processImage(file);
        } else if (isDocumentFile(file)) {
            return await processDocument(file);
        } else {
            throw new Error(`Unsupported file type: ${file.type || file.name}`);
        }
    };

    const processMultipleFiles = async function (files) {
        const results = [];
        const errors = [];

        for (const file of files) {
            try {
                const processed = await processFile(file);
                results.push(processed);
            } catch (error) {
                errors.push({
                    name: file.name,
                    error: error.message
                });
            }
        }

        return { results, errors };
    };

    const estimateStorageNeeded = function (attachments) {
        let totalSize = 0;
        attachments.forEach(att => {
            totalSize += att.data.length;
            if (att.thumbnail) {
                totalSize += att.thumbnail.length;
            }
        });
        return (totalSize * 2) / (1024 * 1024);
    };

    return {
        MAX_IMAGE_SIZE_MB,
        MAX_DOCUMENT_SIZE_MB,
        MAX_IMAGE_WIDTH,
        MAX_IMAGE_HEIGHT,
        THUMBNAIL_WIDTH,
        THUMBNAIL_HEIGHT,
        COMPRESSION_QUALITY,
        SUPPORTED_IMAGE_TYPES,
        SUPPORTED_DOCUMENT_TYPES,
        processImage,
        processDocument,
        processFile,
        processMultipleFiles,
        fileToBase64,
        createImage,
        getLocalStorageUsage,
        estimateStorageNeeded,
        isImageFile,
        isDocumentFile,
        getDocumentTypeLabel
    };

})();

export { ImageCompressor };
