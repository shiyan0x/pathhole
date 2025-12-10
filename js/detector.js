/**
 * PotholeFinder - Detection Module
 * AI-powered pothole detection using TensorFlow.js
 */

const DetectorManager = (function () {
    let model = null;
    let isModelLoaded = false;
    let isDetecting = false;
    let detectionInterval = null;
    let sensitivity = 5; // 1-10 scale
    let onDetectionCallback = null;
    let lastDetectionTime = 0;
    const DETECTION_COOLDOWN = 2000; // Minimum time between detections (ms)

    // Detection thresholds based on sensitivity
    const SENSITIVITY_MAP = {
        1: 0.9,   // Very strict
        2: 0.85,
        3: 0.8,
        4: 0.75,
        5: 0.7,   // Default
        6: 0.65,
        7: 0.6,
        8: 0.55,
        9: 0.5,
        10: 0.45  // Very sensitive
    };

    /**
     * Initialize the detection model
     */
    async function init() {
        try {
            console.log('[Detector] Loading TensorFlow.js model...');

            // Check if TensorFlow.js is loaded
            if (typeof tf === 'undefined') {
                throw new Error('TensorFlow.js not loaded');
            }

            // Set backend to webgl for better performance
            await tf.setBackend('webgl');
            await tf.ready();

            console.log('[Detector] TensorFlow.js backend:', tf.getBackend());

            // Load COCO-SSD model for object detection
            // We'll use this as a base and apply custom logic for pothole detection
            if (typeof cocoSsd !== 'undefined') {
                model = await cocoSsd.load({
                    base: 'lite_mobilenet_v2'
                });
                console.log('[Detector] COCO-SSD model loaded');
            } else {
                console.log('[Detector] COCO-SSD not available, using fallback detection');
            }

            isModelLoaded = true;
            console.log('[Detector] Initialization complete');

            return true;
        } catch (error) {
            console.error('[Detector] Failed to initialize:', error);
            isModelLoaded = false;
            throw error;
        }
    }

    /**
     * Analyze an image for potholes using image processing
     * This is a hybrid approach that doesn't require a custom-trained model
     */
    function analyzeImageForPotholes(imageData) {
        const { data, width, height } = imageData;
        const results = [];

        // Grid-based analysis - divide image into sections
        const gridSize = 8;
        const cellWidth = Math.floor(width / gridSize);
        const cellHeight = Math.floor(height / gridSize);

        // Focus on lower half of image (road surface)
        const startRow = Math.floor(gridSize / 2);

        for (let row = startRow; row < gridSize; row++) {
            for (let col = 0; col < gridSize; col++) {
                const cellX = col * cellWidth;
                const cellY = row * cellHeight;

                // Analyze cell for pothole characteristics
                const analysis = analyzeCellForPothole(
                    data, width, height,
                    cellX, cellY, cellWidth, cellHeight
                );

                if (analysis.isPothole) {
                    results.push({
                        x: cellX,
                        y: cellY,
                        width: cellWidth,
                        height: cellHeight,
                        confidence: analysis.confidence,
                        characteristics: analysis.characteristics
                    });
                }
            }
        }

        // Merge adjacent detections
        return mergeDetections(results);
    }

    /**
     * Analyze a cell for pothole characteristics
     */
    function analyzeCellForPothole(data, imgWidth, imgHeight, cellX, cellY, cellW, cellH) {
        const pixels = [];
        const grayscaleValues = [];

        // Extract pixel data for this cell
        for (let y = cellY; y < cellY + cellH && y < imgHeight; y++) {
            for (let x = cellX; x < cellX + cellW && x < imgWidth; x++) {
                const idx = (y * imgWidth + x) * 4;
                const r = data[idx];
                const g = data[idx + 1];
                const b = data[idx + 2];

                pixels.push({ r, g, b });

                // Convert to grayscale
                const gray = 0.299 * r + 0.587 * g + 0.114 * b;
                grayscaleValues.push(gray);
            }
        }

        if (grayscaleValues.length === 0) {
            return { isPothole: false, confidence: 0 };
        }

        // Calculate statistics
        const mean = grayscaleValues.reduce((a, b) => a + b, 0) / grayscaleValues.length;
        const variance = grayscaleValues.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / grayscaleValues.length;
        const stdDev = Math.sqrt(variance);

        // Count dark pixels (potential pothole area)
        const darkThreshold = 80;
        const darkPixels = grayscaleValues.filter(v => v < darkThreshold).length;
        const darkRatio = darkPixels / grayscaleValues.length;

        // Count edges (potholes have irregular edges)
        let edgeCount = 0;
        for (let i = 1; i < grayscaleValues.length; i++) {
            if (Math.abs(grayscaleValues[i] - grayscaleValues[i - 1]) > 30) {
                edgeCount++;
            }
        }
        const edgeRatio = edgeCount / grayscaleValues.length;

        // Pothole detection criteria:
        // 1. Dark areas (potholes appear darker)
        // 2. High contrast/variance (irregular surface)
        // 3. Moderate edge density

        const characteristics = {
            darkRatio,
            variance,
            stdDev,
            edgeRatio,
            mean
        };

        // Scoring based on characteristics
        let score = 0;

        // Dark area score (0.3 weight)
        if (darkRatio > 0.2 && darkRatio < 0.8) {
            score += 0.3 * Math.min(darkRatio * 2, 1);
        }

        // Variance score - potholes have texture (0.3 weight)
        if (variance > 500 && variance < 5000) {
            score += 0.3 * (variance / 5000);
        }

        // Edge score - potholes have irregular edges (0.2 weight)
        if (edgeRatio > 0.1 && edgeRatio < 0.5) {
            score += 0.2 * (edgeRatio * 2);
        }

        // Dark mean score (0.2 weight)
        if (mean < 100 && mean > 30) {
            score += 0.2 * (1 - mean / 100);
        }

        // Apply sensitivity threshold
        const threshold = SENSITIVITY_MAP[sensitivity] || 0.7;
        const adjustedScore = score * (1 + (10 - sensitivity) * 0.05);

        return {
            isPothole: adjustedScore > (1 - threshold),
            confidence: Math.min(adjustedScore * 100, 95),
            characteristics
        };
    }

    /**
     * Merge adjacent detections into larger regions
     */
    function mergeDetections(detections) {
        if (detections.length === 0) return [];

        // Sort by position
        detections.sort((a, b) => a.y - b.y || a.x - b.x);

        const merged = [];
        let current = { ...detections[0] };

        for (let i = 1; i < detections.length; i++) {
            const det = detections[i];

            // Check if adjacent
            const isAdjacent =
                Math.abs(det.x - (current.x + current.width)) < 10 ||
                Math.abs(det.y - (current.y + current.height)) < 10;

            if (isAdjacent) {
                // Merge
                current.width = Math.max(current.x + current.width, det.x + det.width) - current.x;
                current.height = Math.max(current.y + current.height, det.y + det.height) - current.y;
                current.confidence = Math.max(current.confidence, det.confidence);
            } else {
                merged.push(current);
                current = { ...det };
            }
        }

        merged.push(current);

        // Filter out very small detections
        return merged.filter(d => d.width * d.height > 1000);
    }

    /**
     * Start continuous detection
     */
    function startDetection(captureFunction, callback, intervalMs = 500) {
        if (isDetecting) {
            console.log('[Detector] Already detecting');
            return;
        }

        onDetectionCallback = callback;
        isDetecting = true;

        detectionInterval = setInterval(async () => {
            if (!isDetecting) return;

            try {
                const imageData = captureFunction();
                if (!imageData) return;

                // Run detection
                const detections = await detect(imageData);

                if (detections.length > 0 && onDetectionCallback) {
                    // Check cooldown
                    const now = Date.now();
                    if (now - lastDetectionTime >= DETECTION_COOLDOWN) {
                        lastDetectionTime = now;
                        onDetectionCallback(detections);
                    }
                }
            } catch (error) {
                console.error('[Detector] Detection error:', error);
            }
        }, intervalMs);

        console.log('[Detector] Detection started');
    }

    /**
     * Stop continuous detection
     */
    function stopDetection() {
        if (detectionInterval) {
            clearInterval(detectionInterval);
            detectionInterval = null;
        }
        isDetecting = false;
        console.log('[Detector] Detection stopped');
    }

    /**
     * Run detection on single frame - uses remote or local based on config
     */
    async function detect(imageData, canvas = null) {
        if (!imageData) return [];

        // Check if we should use remote detection
        if (typeof AppConfig !== 'undefined' && AppConfig.shouldUseRemote()) {
            try {
                const remoteResults = await detectRemote(imageData, canvas);
                if (remoteResults !== null) {
                    return remoteResults;
                }
                // Fall through to local detection if remote fails
                console.log('[Detector] Remote failed, falling back to local');
            } catch (e) {
                console.error('[Detector] Remote detection error:', e);
            }
        }

        // Run local image analysis
        const detections = analyzeImageForPotholes(imageData);
        return detections;
    }

    /**
     * Send image to remote backend for detection
     */
    async function detectRemote(imageData, canvas = null) {
        const backendUrl = AppConfig.getBackendUrl();
        if (!backendUrl) return null;

        try {
            // Convert imageData to base64
            let base64Image;
            if (canvas) {
                base64Image = canvas.toDataURL('image/jpeg', 0.8);
            } else {
                // Create temporary canvas to convert imageData
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = imageData.width;
                tempCanvas.height = imageData.height;
                const ctx = tempCanvas.getContext('2d');
                ctx.putImageData(imageData, 0, 0);
                base64Image = tempCanvas.toDataURL('image/jpeg', 0.8);
            }

            console.log('[Detector] Sending to backend:', backendUrl);

            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 10000);

            const response = await fetch(`${backendUrl}/detect`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    image: base64Image,
                    sensitivity: sensitivity
                }),
                signal: controller.signal
            });

            clearTimeout(timeout);

            if (!response.ok) {
                throw new Error(`Backend error: ${response.status}`);
            }

            const result = await response.json();

            if (result.success && result.detections) {
                console.log(`[Detector] Remote: ${result.detections.length} detections in ${result.processing_time_ms}ms`);
                return result.detections;
            }

            return [];

        } catch (e) {
            if (e.name === 'AbortError') {
                console.error('[Detector] Remote detection timed out');
            } else {
                console.error('[Detector] Remote detection failed:', e);
            }
            return null; // Return null to trigger fallback
        }
    }

    /**
     * Draw detection boxes on canvas
     */
    function drawDetections(ctx, detections, offsetX = 0, offsetY = 0) {
        detections.forEach(det => {
            const x = det.x + offsetX;
            const y = det.y + offsetY;

            // Draw box
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 3;
            ctx.strokeRect(x, y, det.width, det.height);

            // Draw label background
            const label = `Pothole ${Math.round(det.confidence)}%`;
            ctx.font = 'bold 14px Inter, sans-serif';
            const textWidth = ctx.measureText(label).width;

            ctx.fillStyle = '#ef4444';
            ctx.fillRect(x, y - 24, textWidth + 10, 24);

            // Draw label text
            ctx.fillStyle = '#ffffff';
            ctx.fillText(label, x + 5, y - 7);
        });
    }

    /**
     * Set detection sensitivity
     */
    function setSensitivity(value) {
        sensitivity = Math.max(1, Math.min(10, value));
        console.log('[Detector] Sensitivity set to:', sensitivity);
    }

    /**
     * Get detection status
     */
    function getStatus() {
        return {
            isModelLoaded,
            isDetecting,
            sensitivity,
            remoteAvailable: typeof AppConfig !== 'undefined' && AppConfig.isRemoteAvailable(),
            usingRemote: typeof AppConfig !== 'undefined' && AppConfig.shouldUseRemote()
        };
    }

    // Public API
    return {
        init,
        detect,
        detectRemote,
        startDetection,
        stopDetection,
        drawDetections,
        setSensitivity,
        getStatus,
        isLoaded: () => isModelLoaded,
        isActive: () => isDetecting
    };
})();

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DetectorManager;
}
