/**
 * PotholeFinder - Camera Module
 * Handles camera access and video stream management
 */

const CameraManager = (function () {
    let videoElement = null;
    let canvasElement = null;
    let stream = null;
    let currentFacingMode = 'environment'; // 'environment' = back camera, 'user' = front
    let isActive = false;

    const constraints = {
        video: {
            facingMode: 'environment',
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 }
        },
        audio: false
    };

    /**
     * Initialize camera module
     */
    function init(videoEl, canvasEl) {
        videoElement = videoEl;
        canvasElement = canvasEl;

        if (canvasElement) {
            canvasElement.width = 640;
            canvasElement.height = 480;
        }

        console.log('[Camera] Initialized');
    }

    /**
     * Check if camera is supported
     */
    function isSupported() {
        return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    }

    /**
     * Request camera permissions
     */
    async function requestPermission() {
        try {
            const result = await navigator.permissions.query({ name: 'camera' });
            return result.state;
        } catch (error) {
            // Permissions API not supported, try direct access
            console.log('[Camera] Permissions API not supported');
            return 'prompt';
        }
    }

    /**
     * Start the camera stream
     */
    async function start() {
        if (!isSupported()) {
            throw new Error('Camera not supported on this device');
        }

        try {
            // Stop any existing stream
            stop();

            // Update constraints with current facing mode
            const currentConstraints = {
                ...constraints,
                video: {
                    ...constraints.video,
                    facingMode: currentFacingMode
                }
            };

            // Request camera access
            stream = await navigator.mediaDevices.getUserMedia(currentConstraints);

            if (videoElement) {
                videoElement.srcObject = stream;

                // Wait for video to be ready
                await new Promise((resolve) => {
                    videoElement.onloadedmetadata = () => {
                        videoElement.play();
                        resolve();
                    };
                });

                // Update canvas size to match video
                if (canvasElement) {
                    canvasElement.width = videoElement.videoWidth;
                    canvasElement.height = videoElement.videoHeight;
                }
            }

            isActive = true;
            console.log('[Camera] Stream started');

            return stream;
        } catch (error) {
            console.error('[Camera] Failed to start:', error);

            // Provide user-friendly error messages
            if (error.name === 'NotAllowedError') {
                throw new Error('Camera permission denied. Please allow camera access.');
            } else if (error.name === 'NotFoundError') {
                throw new Error('No camera found on this device.');
            } else if (error.name === 'NotReadableError') {
                throw new Error('Camera is already in use by another application.');
            } else {
                throw new Error(`Camera error: ${error.message}`);
            }
        }
    }

    /**
     * Stop the camera stream
     */
    function stop() {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            stream = null;
        }

        if (videoElement) {
            videoElement.srcObject = null;
        }

        isActive = false;
        console.log('[Camera] Stream stopped');
    }

    /**
     * Switch between front and back cameras
     */
    async function switchCamera() {
        currentFacingMode = currentFacingMode === 'environment' ? 'user' : 'environment';

        if (isActive) {
            await start();
        }

        console.log('[Camera] Switched to:', currentFacingMode);
        return currentFacingMode;
    }

    /**
     * Get available cameras
     */
    async function getAvailableCameras() {
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            return devices.filter(device => device.kind === 'videoinput');
        } catch (error) {
            console.error('[Camera] Failed to enumerate devices:', error);
            return [];
        }
    }

    /**
     * Capture current frame as image data
     */
    function captureFrame() {
        if (!videoElement || !canvasElement || !isActive) {
            return null;
        }

        const ctx = canvasElement.getContext('2d');

        // Draw current video frame to canvas
        ctx.drawImage(
            videoElement,
            0, 0,
            canvasElement.width,
            canvasElement.height
        );

        return ctx.getImageData(0, 0, canvasElement.width, canvasElement.height);
    }

    /**
     * Capture current frame as data URL (for saving)
     */
    function capturePhoto() {
        if (!videoElement || !canvasElement || !isActive) {
            return null;
        }

        const ctx = canvasElement.getContext('2d');

        // Draw current video frame to canvas
        ctx.drawImage(
            videoElement,
            0, 0,
            canvasElement.width,
            canvasElement.height
        );

        return canvasElement.toDataURL('image/jpeg', 0.8);
    }

    /**
     * Get video dimensions
     */
    function getDimensions() {
        if (!videoElement) {
            return { width: 0, height: 0 };
        }

        return {
            width: videoElement.videoWidth,
            height: videoElement.videoHeight
        };
    }

    /**
     * Check if camera is active
     */
    function getIsActive() {
        return isActive;
    }

    /**
     * Get current facing mode
     */
    function getFacingMode() {
        return currentFacingMode;
    }

    // Public API
    return {
        init,
        isSupported,
        requestPermission,
        start,
        stop,
        switchCamera,
        getAvailableCameras,
        captureFrame,
        capturePhoto,
        getDimensions,
        isActive: getIsActive,
        facingMode: getFacingMode
    };
})();

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CameraManager;
}
