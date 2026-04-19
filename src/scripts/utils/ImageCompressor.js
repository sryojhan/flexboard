
const ImageCompressor = (function () {

    const MAX_IMAGE_SIZE_MB = 2;
    const MAX_IMAGE_WIDTH = 1920;
    const MAX_IMAGE_HEIGHT = 1080;
    const THUMBNAIL_WIDTH = 100;
    const THUMBNAIL_HEIGHT = 100;
    const COMPRESSION_QUALITY = 0.8;

    const getLocalStorageUsage = function () {
        let totalSize = 0;
        for (let key in window.localStorage) {
            if (window.localStorage.hasOwnProperty(key)) {
                totalSize += (window.localStorage[key].length + key.length) * 2;
            }
        }
        return totalSize / (1024 * 1024);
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

    const compressUntilSize = function (canvas, maxSizeBytes) {
        return new Promise(async (resolve) => {
            let quality = COMPRESSION_QUALITY;
            let result = await compressImage(canvas, quality);

            while (result.size > maxSizeBytes && quality > 0.1) {
                quality -= 0.1;
                result = await compressImage(canvas, quality);
            }

            resolve(result);
        });
    };

    const processImage = async function (file) {
        if (!file.type.startsWith('image/')) {
            throw new Error('File is not an image');
        }

        const maxSizeBytes = MAX_IMAGE_SIZE_MB * 1024 * 1024;

        if (file.size > maxSizeBytes * 2) {
            throw new Error(`Image is too large. Maximum size is ${MAX_IMAGE_SIZE_MB}MB after compression.`);
        }

        const base64 = await fileToBase64(file);
        const img = await createImage(base64);

        const mainCanvas = drawImageToCanvas(img, MAX_IMAGE_WIDTH, MAX_IMAGE_HEIGHT);
        const mainResult = await compressUntilSize(mainCanvas, maxSizeBytes);

        const thumbnailCanvas = drawImageToCanvas(img, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT);
        const thumbnailResult = await compressImage(thumbnailCanvas, 0.7);

        return {
            name: file.name,
            type: 'image',
            mimeType: file.type,
            originalSize: file.size,
            compressedSize: mainResult.size,
            data: mainResult.data,
            thumbnail: thumbnailResult.data,
            width: mainCanvas.width,
            height: mainCanvas.height
        };
    };

    const processMultipleImages = async function (files) {
        const results = [];
        const errors = [];

        for (const file of files) {
            try {
                const processed = await processImage(file);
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

    const estimateStorageNeeded = function (images) {
        let totalSize = 0;
        images.forEach(img => {
            totalSize += img.data.length;
            if (img.thumbnail) {
                totalSize += img.thumbnail.length;
            }
        });
        return (totalSize * 2) / (1024 * 1024);
    };

    return {
        MAX_IMAGE_SIZE_MB,
        MAX_IMAGE_WIDTH,
        MAX_IMAGE_HEIGHT,
        THUMBNAIL_WIDTH,
        THUMBNAIL_HEIGHT,
        COMPRESSION_QUALITY,
        processImage,
        processMultipleImages,
        fileToBase64,
        createImage,
        getLocalStorageUsage,
        estimateStorageNeeded
    };

})();

export { ImageCompressor };
