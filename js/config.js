/**
 * PotholeFinder - Configuration Module
 * Manages app settings including backend server configuration
 */

const AppConfig = (function () {
    const STORAGE_KEY = 'potholefinder_config';

    // Default configuration
    const defaults = {
        // Backend server settings
        backendUrl: '',  // Empty = use local detection
        useRemoteDetection: false,
        connectionTimeout: 10000,  // 10 seconds

        // Detection settings
        detectionMode: 'auto',  // 'local', 'remote', 'auto'
        sensitivity: 5,
        autoCapture: true,
        soundAlerts: true,

        // UI settings
        darkMode: true,

        // Connection status
        lastConnectionTest: null,
        backendConnected: false
    };

    let config = { ...defaults };

    /**
     * Initialize configuration from storage
     */
    function init() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                config = { ...defaults, ...JSON.parse(saved) };
            }
            console.log('[Config] Loaded:', config);
        } catch (e) {
            console.error('[Config] Failed to load:', e);
            config = { ...defaults };
        }
        return config;
    }

    /**
     * Save configuration to storage
     */
    function save() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
            console.log('[Config] Saved');
        } catch (e) {
            console.error('[Config] Failed to save:', e);
        }
    }

    /**
     * Get a config value
     */
    function get(key) {
        return config[key];
    }

    /**
     * Set a config value
     */
    function set(key, value) {
        config[key] = value;
        save();
        return value;
    }

    /**
     * Set backend URL and test connection
     */
    async function setBackendUrl(url) {
        // Clean and validate URL
        url = url.trim();
        if (url && !url.startsWith('http')) {
            url = 'https://' + url;
        }
        // Remove trailing slash
        url = url.replace(/\/$/, '');

        config.backendUrl = url;
        config.useRemoteDetection = !!url;

        if (url) {
            const connected = await testConnection();
            config.backendConnected = connected;
        } else {
            config.backendConnected = false;
        }

        save();
        return config.backendConnected;
    }

    /**
     * Test connection to backend server
     */
    async function testConnection() {
        if (!config.backendUrl) {
            return false;
        }

        try {
            console.log('[Config] Testing connection to:', config.backendUrl);
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 5000);

            const response = await fetch(`${config.backendUrl}/health`, {
                method: 'GET',
                signal: controller.signal
            });

            clearTimeout(timeout);

            if (response.ok) {
                const data = await response.json();
                config.lastConnectionTest = new Date().toISOString();
                config.backendConnected = data.status === 'healthy';
                console.log('[Config] Backend connected:', data);
                save();
                return true;
            }
        } catch (e) {
            console.error('[Config] Connection test failed:', e);
        }

        config.backendConnected = false;
        save();
        return false;
    }

    /**
     * Get full config object
     */
    function getAll() {
        return { ...config };
    }

    /**
     * Reset to defaults
     */
    function reset() {
        config = { ...defaults };
        save();
        return config;
    }

    /**
     * Check if remote detection is available
     */
    function isRemoteAvailable() {
        return config.useRemoteDetection && config.backendConnected;
    }

    /**
     * Should use remote detection based on current config
     */
    function shouldUseRemote() {
        if (config.detectionMode === 'local') return false;
        if (config.detectionMode === 'remote') return isRemoteAvailable();
        // Auto mode - use remote if available
        return isRemoteAvailable();
    }

    // Public API
    return {
        init,
        get,
        set,
        getAll,
        reset,
        setBackendUrl,
        testConnection,
        isRemoteAvailable,
        shouldUseRemote,
        getBackendUrl: () => config.backendUrl,
        isConnected: () => config.backendConnected
    };
})();

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AppConfig;
}
