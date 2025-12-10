/**
 * PotholeFinder - Main Application
 * Orchestrates all modules and handles UI interactions
 */

const App = (function () {
    // State
    let isInitialized = false;
    let currentSection = 'camera';
    let isDarkMode = true;
    let soundEnabled = true;
    let autoCapture = true;

    // Audio for alerts
    let alertSound = null;

    // DOM Elements
    const elements = {
        // Splash & App
        splashScreen: null,
        appContainer: null,

        // Header
        themeToggle: null,
        menuBtn: null,

        // Status bar
        gpsStatus: null,
        detectionStatus: null,
        countStatus: null,

        // Camera
        cameraFeed: null,
        detectionCanvas: null,
        detectionOverlay: null,
        confidenceValue: null,
        switchCameraBtn: null,
        captureBtn: null,
        toggleDetectionBtn: null,

        // Stats
        todayCount: null,
        totalCount: null,
        accuracyValue: null,

        // Map
        mapContainer: null,
        locateBtn: null,
        heatmapBtn: null,
        refreshMapBtn: null,

        // History
        historyList: null,
        exportBtn: null,
        clearHistoryBtn: null,

        // Settings
        sensitivitySlider: null,
        sensitivityValue: null,
        autoCaptureCheckbox: null,
        soundAlertsCheckbox: null,
        darkModeCheckbox: null,
        exportAllBtn: null,
        importBtn: null,
        clearAllBtn: null,

        // Navigation
        navItems: null,
        sections: null,

        // Toast
        toast: null,
        toastMessage: null,

        // Modals
        potholeModal: null,
        permissionModal: null,
        grantPermissionsBtn: null,

        // Backend settings
        backendUrlInput: null,
        testConnectionBtn: null,
        connectionStatus: null,
        detectionModeSelect: null
    };

    /**
     * Initialize the application
     */
    async function init() {
        console.log('[App] Initializing PotholeFinder...');

        try {
            // Cache DOM elements
            cacheElements();

            // Initialize storage
            await StorageManager.init();
            console.log('[App] Storage initialized');

            // Load settings
            await loadSettings();

            // Initialize audio
            initAudio();

            // Initialize camera
            CameraManager.init(elements.cameraFeed, elements.detectionCanvas);

            // Initialize detector
            await DetectorManager.init();
            updateStatus('detection', 'AI: Ready', 'active');

            // Initialize map (deferred until tab is active)

            // Setup event listeners
            setupEventListeners();

            // Check permissions
            await checkPermissions();

            // Update stats
            await updateStats();

            // Load history
            await loadHistory();

            // Register service worker
            registerServiceWorker();

            // Hide splash screen
            hideSplash();

            isInitialized = true;
            console.log('[App] Initialization complete');

        } catch (error) {
            console.error('[App] Initialization failed:', error);
            showToast('Failed to initialize app: ' + error.message, 'error');
            hideSplash();
        }
    }

    /**
     * Cache DOM elements
     */
    function cacheElements() {
        elements.splashScreen = document.getElementById('splash-screen');
        elements.appContainer = document.getElementById('app');

        elements.themeToggle = document.getElementById('theme-toggle');
        elements.menuBtn = document.getElementById('menu-btn');

        elements.gpsStatus = document.getElementById('gps-status');
        elements.detectionStatus = document.getElementById('detection-status');
        elements.countStatus = document.getElementById('count-status');

        elements.cameraFeed = document.getElementById('camera-feed');
        elements.detectionCanvas = document.getElementById('detection-canvas');
        elements.detectionOverlay = document.getElementById('detection-overlay');
        elements.confidenceValue = document.getElementById('confidence-value');
        elements.switchCameraBtn = document.getElementById('switch-camera-btn');
        elements.captureBtn = document.getElementById('capture-btn');
        elements.toggleDetectionBtn = document.getElementById('toggle-detection-btn');

        elements.todayCount = document.getElementById('today-count');
        elements.totalCount = document.getElementById('total-count');
        elements.accuracyValue = document.getElementById('accuracy-value');

        elements.mapContainer = document.getElementById('map');
        elements.locateBtn = document.getElementById('locate-btn');
        elements.heatmapBtn = document.getElementById('heatmap-btn');
        elements.refreshMapBtn = document.getElementById('refresh-map-btn');

        elements.historyList = document.getElementById('history-list');
        elements.exportBtn = document.getElementById('export-btn');
        elements.clearHistoryBtn = document.getElementById('clear-history-btn');

        elements.sensitivitySlider = document.getElementById('sensitivity-slider');
        elements.sensitivityValue = document.getElementById('sensitivity-value');
        elements.autoCaptureCheckbox = document.getElementById('auto-capture');
        elements.soundAlertsCheckbox = document.getElementById('sound-alerts');
        elements.darkModeCheckbox = document.getElementById('dark-mode');
        elements.exportAllBtn = document.getElementById('export-all-btn');
        elements.importBtn = document.getElementById('import-btn');
        elements.clearAllBtn = document.getElementById('clear-all-btn');

        elements.navItems = document.querySelectorAll('.nav-item');
        elements.sections = document.querySelectorAll('.content-section');

        elements.toast = document.getElementById('toast');
        elements.toastMessage = elements.toast?.querySelector('.toast-message');

        elements.potholeModal = document.getElementById('pothole-modal');
        elements.permissionModal = document.getElementById('permission-modal');
        elements.grantPermissionsBtn = document.getElementById('grant-permissions-btn');

        // Backend settings
        elements.backendUrlInput = document.getElementById('backend-url');
        elements.testConnectionBtn = document.getElementById('test-connection-btn');
        elements.connectionStatus = document.getElementById('connection-status');
        elements.detectionModeSelect = document.getElementById('detection-mode');
    }

    /**
     * Setup event listeners
     */
    function setupEventListeners() {
        // Navigation
        elements.navItems.forEach(item => {
            item.addEventListener('click', () => {
                const section = item.dataset.section;
                switchSection(section);
            });
        });

        // Theme toggle
        elements.themeToggle?.addEventListener('click', toggleTheme);

        // Camera controls
        elements.switchCameraBtn?.addEventListener('click', switchCamera);
        elements.captureBtn?.addEventListener('click', manualCapture);
        elements.toggleDetectionBtn?.addEventListener('click', toggleDetection);

        // Map controls
        elements.locateBtn?.addEventListener('click', centerOnUser);
        elements.refreshMapBtn?.addEventListener('click', refreshMap);

        // History controls
        elements.exportBtn?.addEventListener('click', exportData);
        elements.clearHistoryBtn?.addEventListener('click', clearHistory);

        // Settings controls
        elements.sensitivitySlider?.addEventListener('input', updateSensitivity);
        elements.autoCaptureCheckbox?.addEventListener('change', toggleAutoCapture);
        elements.soundAlertsCheckbox?.addEventListener('change', toggleSoundAlerts);
        elements.darkModeCheckbox?.addEventListener('change', toggleDarkMode);
        elements.exportAllBtn?.addEventListener('click', exportData);
        elements.clearAllBtn?.addEventListener('click', clearAllData);

        // Backend settings
        elements.testConnectionBtn?.addEventListener('click', testBackendConnection);
        elements.backendUrlInput?.addEventListener('change', onBackendUrlChange);
        elements.detectionModeSelect?.addEventListener('change', onDetectionModeChange);

        // Permission modal
        elements.grantPermissionsBtn?.addEventListener('click', requestPermissions);

        // Modal close buttons
        document.querySelectorAll('.modal-close, .modal-overlay').forEach(el => {
            el.addEventListener('click', closeModals);
        });

        // Handle visibility change
        document.addEventListener('visibilitychange', handleVisibilityChange);

        // Handle resize
        window.addEventListener('resize', handleResize);
    }

    /**
     * Load saved settings
     */
    async function loadSettings() {
        isDarkMode = await StorageManager.getSetting('darkMode', true);
        soundEnabled = await StorageManager.getSetting('soundEnabled', true);
        autoCapture = await StorageManager.getSetting('autoCapture', true);
        const sensitivity = await StorageManager.getSetting('sensitivity', 5);

        // Apply settings
        document.documentElement.setAttribute('data-theme', isDarkMode ? 'dark' : 'light');

        if (elements.darkModeCheckbox) {
            elements.darkModeCheckbox.checked = isDarkMode;
        }
        if (elements.soundAlertsCheckbox) {
            elements.soundAlertsCheckbox.checked = soundEnabled;
        }
        if (elements.autoCaptureCheckbox) {
            elements.autoCaptureCheckbox.checked = autoCapture;
        }
        if (elements.sensitivitySlider) {
            elements.sensitivitySlider.value = sensitivity;
            elements.sensitivityValue.textContent = sensitivity;
            DetectorManager.setSensitivity(sensitivity);
        }

        // Load backend config
        if (typeof AppConfig !== 'undefined') {
            AppConfig.init();
            const config = AppConfig.getAll();

            if (elements.backendUrlInput) {
                elements.backendUrlInput.value = config.backendUrl || '';
            }
            if (elements.detectionModeSelect) {
                elements.detectionModeSelect.value = config.detectionMode || 'auto';
            }
            updateConnectionStatus();
        }

        updateThemeIcon();
    }

    /**
     * Initialize audio for alerts
     */
    function initAudio() {
        try {
            // Create audio context for alert sound
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                alertSound = new AudioContext();
            }
        } catch (error) {
            console.log('[App] Audio not available');
        }
    }

    /**
     * Play alert sound
     */
    function playAlertSound() {
        if (!soundEnabled || !alertSound) return;

        try {
            const oscillator = alertSound.createOscillator();
            const gainNode = alertSound.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(alertSound.destination);

            oscillator.frequency.value = 800;
            oscillator.type = 'sine';

            gainNode.gain.setValueAtTime(0.3, alertSound.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, alertSound.currentTime + 0.5);

            oscillator.start(alertSound.currentTime);
            oscillator.stop(alertSound.currentTime + 0.5);
        } catch (error) {
            console.log('[App] Could not play sound');
        }
    }

    /**
     * Check and request permissions
     */
    async function checkPermissions() {
        const cameraSupported = CameraManager.isSupported();
        const geoSupported = MapManager.isGeolocationSupported();

        if (!cameraSupported || !geoSupported) {
            showToast('Some features may not work on this device', 'warning');
        }

        // Try to get current position
        try {
            const location = await MapManager.getCurrentPosition();
            updateStatus('gps', `GPS: ${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`, 'active');
        } catch (error) {
            updateStatus('gps', 'GPS: Unavailable', 'error');
        }
    }

    /**
     * Request camera and location permissions
     */
    async function requestPermissions() {
        closeModals();

        try {
            // Request camera
            await CameraManager.start();

            // Start detection
            startDetection();

            // Request location and start tracking
            await MapManager.getCurrentPosition();
            MapManager.startTracking(onLocationUpdate);

            showToast('Permissions granted!', 'success');
        } catch (error) {
            showToast(error.message, 'error');
        }
    }

    /**
     * Switch between sections
     */
    function switchSection(sectionId) {
        currentSection = sectionId;

        // Update nav items
        elements.navItems.forEach(item => {
            item.classList.toggle('active', item.dataset.section === sectionId);
        });

        // Update sections
        elements.sections.forEach(section => {
            section.classList.toggle('active', section.id === `${sectionId}-section`);
        });

        // Handle section-specific logic
        if (sectionId === 'camera') {
            // Ensure camera is running
            if (!CameraManager.isActive()) {
                CameraManager.start().then(() => {
                    if (autoCapture) {
                        startDetection();
                    }
                }).catch(error => {
                    showToast(error.message, 'error');
                });
            }
        } else if (sectionId === 'map') {
            // Initialize map if not done
            initMap();
        } else if (sectionId === 'history') {
            loadHistory();
        }
    }

    /**
     * Initialize map (lazy load)
     */
    async function initMap() {
        if (!MapManager.getMap()) {
            try {
                MapManager.init('map');

                // Load existing markers
                const potholes = await StorageManager.getAllPotholes();
                await MapManager.loadPotholeMarkers(potholes);

                // Center on user
                await MapManager.centerOnUser();

                // Start tracking
                MapManager.startTracking(onLocationUpdate);
            } catch (error) {
                console.error('[App] Map init error:', error);
            }
        } else {
            MapManager.invalidateSize();
        }
    }

    /**
     * Start pothole detection
     */
    function startDetection() {
        DetectorManager.startDetection(
            () => CameraManager.captureFrame(),
            onPotholeDetected,
            500 // Check every 500ms
        );

        elements.toggleDetectionBtn?.classList.add('active');
        updateStatus('detection', 'AI: Scanning...', 'active');
    }

    /**
     * Stop pothole detection
     */
    function stopDetection() {
        DetectorManager.stopDetection();
        elements.toggleDetectionBtn?.classList.remove('active');
        updateStatus('detection', 'AI: Paused', '');
    }

    /**
     * Toggle detection on/off
     */
    function toggleDetection() {
        if (DetectorManager.isActive()) {
            stopDetection();
        } else {
            startDetection();
        }
    }

    /**
     * Handle pothole detection
     */
    async function onPotholeDetected(detections) {
        if (detections.length === 0) return;

        const detection = detections[0]; // Take highest confidence detection

        console.log('[App] Pothole detected!', detection);

        // Show overlay
        showDetectionOverlay(detection.confidence);

        // Play sound
        playAlertSound();

        // Vibrate if supported
        if (navigator.vibrate) {
            navigator.vibrate([100, 50, 100]);
        }

        // Auto-capture if enabled
        if (autoCapture) {
            await capturePothole(detection);
        }

        // Hide overlay after 2 seconds
        setTimeout(() => {
            hideDetectionOverlay();
        }, 2000);
    }

    /**
     * Show detection overlay
     */
    function showDetectionOverlay(confidence) {
        if (elements.detectionOverlay) {
            elements.detectionOverlay.classList.remove('hidden');
            if (elements.confidenceValue) {
                elements.confidenceValue.textContent = Math.round(confidence) + '%';
            }
        }
    }

    /**
     * Hide detection overlay
     */
    function hideDetectionOverlay() {
        if (elements.detectionOverlay) {
            elements.detectionOverlay.classList.add('hidden');
        }
    }

    /**
     * Capture and save pothole
     */
    async function capturePothole(detection) {
        try {
            // Get location
            const location = MapManager.getLocation();

            if (!location) {
                showToast('Location unavailable. Cannot save pothole.', 'warning');
                return;
            }

            // Capture photo
            const image = CameraManager.capturePhoto();

            // Save to storage
            const pothole = await StorageManager.addPothole({
                latitude: location.latitude,
                longitude: location.longitude,
                accuracy: location.accuracy,
                confidence: detection.confidence,
                image: image
            });

            // Add marker to map
            if (MapManager.getMap()) {
                MapManager.addPotholeMarker(pothole);
            }

            // Update stats
            await updateStats();

            showToast('Pothole captured and saved!', 'success');

        } catch (error) {
            console.error('[App] Failed to capture pothole:', error);
            showToast('Failed to save pothole', 'error');
        }
    }

    /**
     * Manual capture button
     */
    async function manualCapture() {
        const detection = { confidence: 100 }; // Manual = 100% confidence
        await capturePothole(detection);
    }

    /**
     * Switch camera
     */
    async function switchCamera() {
        try {
            const wasDetecting = DetectorManager.isActive();

            if (wasDetecting) {
                stopDetection();
            }

            await CameraManager.switchCamera();

            if (wasDetecting) {
                startDetection();
            }

            showToast('Camera switched', 'success');
        } catch (error) {
            showToast('Failed to switch camera', 'error');
        }
    }

    /**
     * Update status bar item
     */
    function updateStatus(type, text, state = '') {
        const element = elements[`${type}Status`];
        if (element) {
            const textEl = element.querySelector('.status-text');
            if (textEl) {
                textEl.textContent = text;
            }
            element.className = `status-item ${state}`;
        }
    }

    /**
     * Update statistics
     */
    async function updateStats() {
        const todayCount = await StorageManager.getTodayCount();
        const totalCount = await StorageManager.getTotalCount();

        if (elements.todayCount) {
            elements.todayCount.textContent = todayCount;
        }
        if (elements.totalCount) {
            elements.totalCount.textContent = totalCount;
        }
        if (elements.countStatus) {
            const textEl = elements.countStatus.querySelector('.status-text');
            if (textEl) {
                textEl.textContent = `Found: ${totalCount}`;
            }
        }
    }

    /**
     * Load history items
     */
    async function loadHistory() {
        const potholes = await StorageManager.getAllPotholes();

        if (!elements.historyList) return;

        if (potholes.length === 0) {
            elements.historyList.innerHTML = `
                <div class="empty-state">
                    <span class="empty-icon">🕳️</span>
                    <p>No potholes detected yet</p>
                    <small>Start scanning to find potholes</small>
                </div>
            `;
            return;
        }

        elements.historyList.innerHTML = potholes.map(pothole => `
            <div class="history-item" data-id="${pothole.id}">
                <img src="${pothole.image || 'data:image/svg+xml,<svg xmlns=\"http://www.w3.org/2000/svg\"/>'}" 
                     alt="Pothole" class="history-thumbnail" 
                     onerror="this.style.display='none'">
                <div class="history-info">
                    <div class="history-location">
                        Pothole #${pothole.id}
                    </div>
                    <div class="history-meta">
                        <span>📍 ${pothole.latitude.toFixed(4)}, ${pothole.longitude.toFixed(4)}</span>
                        <span>⏱️ ${formatDate(pothole.timestamp)}</span>
                    </div>
                </div>
                <div class="history-actions">
                    <button class="history-action-btn" onclick="App.navigateToPothole(${pothole.latitude}, ${pothole.longitude})" title="Navigate">
                        🧭
                    </button>
                    <button class="history-action-btn" onclick="App.deletePothole(${pothole.id})" title="Delete">
                        🗑️
                    </button>
                </div>
            </div>
        `).join('');
    }

    /**
     * Format date for display
     */
    function formatDate(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now - date;

        if (diff < 60000) {
            return 'Just now';
        } else if (diff < 3600000) {
            return `${Math.floor(diff / 60000)}m ago`;
        } else if (diff < 86400000) {
            return `${Math.floor(diff / 3600000)}h ago`;
        } else {
            return date.toLocaleDateString();
        }
    }

    /**
     * Navigate to pothole location
     */
    function navigateToPothole(lat, lng) {
        MapManager.navigateTo(lat, lng);
    }

    /**
     * Delete a pothole
     */
    async function deletePothole(id) {
        if (!confirm('Are you sure you want to delete this pothole?')) {
            return;
        }

        try {
            await StorageManager.deletePothole(id);
            MapManager.removePotholeMarker(id);
            await updateStats();
            await loadHistory();
            showToast('Pothole deleted', 'success');
        } catch (error) {
            showToast('Failed to delete pothole', 'error');
        }
    }

    /**
     * Export data
     */
    async function exportData() {
        try {
            const data = await StorageManager.exportData();
            const blob = new Blob([data], { type: 'application/json' });
            const url = URL.createObjectURL(blob);

            const a = document.createElement('a');
            a.href = url;
            a.download = `potholefinder-export-${Date.now()}.json`;
            a.click();

            URL.revokeObjectURL(url);

            showToast('Data exported successfully', 'success');
        } catch (error) {
            showToast('Export failed', 'error');
        }
    }

    /**
     * Clear history
     */
    async function clearHistory() {
        if (!confirm('Are you sure you want to clear all history?')) {
            return;
        }

        await clearAllData();
    }

    /**
     * Clear all data
     */
    async function clearAllData() {
        if (!confirm('This will delete ALL detected potholes. Continue?')) {
            return;
        }

        try {
            await StorageManager.clearAll();
            MapManager.clearPotholeMarkers();
            await updateStats();
            await loadHistory();
            showToast('All data cleared', 'success');
        } catch (error) {
            showToast('Failed to clear data', 'error');
        }
    }

    /**
     * Center map on user
     */
    async function centerOnUser() {
        try {
            await MapManager.centerOnUser();
        } catch (error) {
            showToast(error.message, 'error');
        }
    }

    /**
     * Refresh map markers
     */
    async function refreshMap() {
        const potholes = await StorageManager.getAllPotholes();
        await MapManager.loadPotholeMarkers(potholes);
        showToast('Map refreshed', 'success');
    }

    /**
     * Toggle theme
     */
    function toggleTheme() {
        isDarkMode = !isDarkMode;
        document.documentElement.setAttribute('data-theme', isDarkMode ? 'dark' : 'light');
        StorageManager.saveSetting('darkMode', isDarkMode);
        updateThemeIcon();

        if (elements.darkModeCheckbox) {
            elements.darkModeCheckbox.checked = isDarkMode;
        }
    }

    /**
     * Update theme icon
     */
    function updateThemeIcon() {
        const icon = elements.themeToggle?.querySelector('.icon');
        if (icon) {
            icon.textContent = isDarkMode ? '🌙' : '☀️';
        }
    }

    /**
     * Toggle dark mode from settings
     */
    function toggleDarkMode(e) {
        isDarkMode = e.target.checked;
        document.documentElement.setAttribute('data-theme', isDarkMode ? 'dark' : 'light');
        StorageManager.saveSetting('darkMode', isDarkMode);
        updateThemeIcon();
    }

    /**
     * Update sensitivity
     */
    function updateSensitivity(e) {
        const value = parseInt(e.target.value);
        elements.sensitivityValue.textContent = value;
        DetectorManager.setSensitivity(value);
        StorageManager.saveSetting('sensitivity', value);
    }

    /**
     * Toggle auto capture
     */
    function toggleAutoCapture(e) {
        autoCapture = e.target.checked;
        StorageManager.saveSetting('autoCapture', autoCapture);
    }

    /**
     * Toggle sound alerts
     */
    function toggleSoundAlerts(e) {
        soundEnabled = e.target.checked;
        StorageManager.saveSetting('soundEnabled', soundEnabled);
    }

    /**
     * Test backend connection
     */
    async function testBackendConnection() {
        const url = elements.backendUrlInput?.value?.trim();

        if (!url) {
            showToast('Please enter a backend URL', 'warning');
            return;
        }

        // Update status to connecting
        if (elements.connectionStatus) {
            elements.connectionStatus.textContent = 'Connecting...';
            elements.connectionStatus.className = 'status-badge connecting';
        }

        try {
            const connected = await AppConfig.setBackendUrl(url);

            if (connected) {
                showToast('Connected to backend server!', 'success');
            } else {
                showToast('Failed to connect to backend', 'error');
            }

            updateConnectionStatus();
        } catch (error) {
            showToast('Connection error: ' + error.message, 'error');
            updateConnectionStatus();
        }
    }

    /**
     * Handle backend URL change
     */
    async function onBackendUrlChange(e) {
        const url = e.target.value.trim();

        if (!url) {
            // Clear backend URL
            await AppConfig.setBackendUrl('');
            updateConnectionStatus();
            showToast('Backend disabled, using local detection', 'info');
        }
    }

    /**
     * Handle detection mode change
     */
    function onDetectionModeChange(e) {
        const mode = e.target.value;
        AppConfig.set('detectionMode', mode);

        const modeNames = {
            'auto': 'Auto (Remote if available)',
            'remote': 'Remote Only',
            'local': 'Local Only'
        };

        showToast(`Detection mode: ${modeNames[mode]}`, 'info');
    }

    /**
     * Update connection status indicator
     */
    function updateConnectionStatus() {
        if (!elements.connectionStatus) return;

        const isConnected = AppConfig.isConnected();
        const hasUrl = AppConfig.getBackendUrl();

        if (isConnected) {
            elements.connectionStatus.textContent = 'Connected';
            elements.connectionStatus.className = 'status-badge connected';
        } else if (hasUrl) {
            elements.connectionStatus.textContent = 'Disconnected';
            elements.connectionStatus.className = 'status-badge disconnected';
        } else {
            elements.connectionStatus.textContent = 'Not Configured';
            elements.connectionStatus.className = 'status-badge disconnected';
        }
    }

    /**
     * Handle location updates
     */
    function onLocationUpdate(location) {
        updateStatus('gps', `GPS: ${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`, 'active');
    }

    /**
     * Handle visibility change
     */
    function handleVisibilityChange() {
        if (document.hidden) {
            // Stop camera when app is hidden
            stopDetection();
        } else {
            // Resume if on camera section
            if (currentSection === 'camera' && autoCapture) {
                startDetection();
            }
        }
    }

    /**
     * Handle window resize
     */
    function handleResize() {
        if (currentSection === 'map') {
            MapManager.invalidateSize();
        }
    }

    /**
     * Show toast notification
     */
    function showToast(message, type = 'info') {
        if (!elements.toast || !elements.toastMessage) return;

        elements.toastMessage.textContent = message;
        elements.toast.className = `toast ${type}`;

        // Remove hidden class
        elements.toast.classList.remove('hidden');

        // Update icon
        const icon = elements.toast.querySelector('.toast-icon');
        if (icon) {
            switch (type) {
                case 'success':
                    icon.textContent = '✓';
                    break;
                case 'error':
                    icon.textContent = '✕';
                    break;
                case 'warning':
                    icon.textContent = '⚠';
                    break;
                default:
                    icon.textContent = 'ℹ';
            }
        }

        // Auto hide after 3 seconds
        setTimeout(() => {
            elements.toast.classList.add('hidden');
        }, 3000);
    }

    /**
     * Close all modals
     */
    function closeModals() {
        document.querySelectorAll('.modal').forEach(modal => {
            modal.classList.add('hidden');
        });
    }

    /**
     * Hide splash screen
     */
    function hideSplash() {
        setTimeout(() => {
            if (elements.splashScreen) {
                elements.splashScreen.classList.add('hidden');
            }
            if (elements.appContainer) {
                elements.appContainer.classList.add('loaded');
            }
        }, 1500);
    }

    /**
     * Register service worker
     */
    function registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js')
                .then(registration => {
                    console.log('[App] Service Worker registered:', registration.scope);
                })
                .catch(error => {
                    console.log('[App] Service Worker registration failed:', error);
                });
        }
    }

    // Initialize on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Public API
    return {
        init,
        navigateToPothole,
        deletePothole,
        showToast
    };
})();
