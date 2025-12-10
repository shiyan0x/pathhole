/**
 * PotholeFinder - Map Module
 * Handles Leaflet.js map and marker management
 */

const MapManager = (function () {
    let map = null;
    let userMarker = null;
    let potholeMarkers = [];
    let userLocation = null;
    let watchId = null;
    let isTracking = false;
    let onLocationUpdateCallback = null;

    // Default center (will be updated with user location)
    const DEFAULT_CENTER = [20.5937, 78.9629]; // India center
    const DEFAULT_ZOOM = 15;

    // Custom marker icons
    const markerIcons = {
        pothole: null,
        potholeNew: null,
        user: null
    };

    /**
     * Initialize the map
     */
    function init(containerId, options = {}) {
        try {
            // Check if Leaflet is loaded
            if (typeof L === 'undefined') {
                throw new Error('Leaflet.js not loaded');
            }

            // Create map instance
            map = L.map(containerId, {
                center: options.center || DEFAULT_CENTER,
                zoom: options.zoom || DEFAULT_ZOOM,
                zoomControl: false, // We'll add custom controls
                attributionControl: true
            });

            // Add tile layer (OpenStreetMap)
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
                maxZoom: 19
            }).addTo(map);

            // Add zoom control to bottom right
            L.control.zoom({
                position: 'bottomright'
            }).addTo(map);

            // Initialize custom marker icons
            initMarkerIcons();

            console.log('[Map] Initialized');

            return map;
        } catch (error) {
            console.error('[Map] Failed to initialize:', error);
            throw error;
        }
    }

    /**
     * Initialize custom marker icons
     */
    function initMarkerIcons() {
        // Pothole marker (older)
        markerIcons.pothole = L.divIcon({
            className: 'custom-marker-container',
            html: '<div class="custom-marker" style="background: linear-gradient(135deg, #f59e0b, #d97706);">🕳️</div>',
            iconSize: [36, 36],
            iconAnchor: [18, 18],
            popupAnchor: [0, -20]
        });

        // New pothole marker (today)
        markerIcons.potholeNew = L.divIcon({
            className: 'custom-marker-container',
            html: '<div class="custom-marker" style="background: linear-gradient(135deg, #ef4444, #dc2626);">🕳️</div>',
            iconSize: [36, 36],
            iconAnchor: [18, 18],
            popupAnchor: [0, -20]
        });

        // User location marker
        markerIcons.user = L.divIcon({
            className: 'custom-marker-container',
            html: '<div class="custom-marker user-marker" style="background: linear-gradient(135deg, #6366f1, #4f46e5);">📍</div>',
            iconSize: [36, 36],
            iconAnchor: [18, 18],
            popupAnchor: [0, -20]
        });
    }

    /**
     * Check if geolocation is supported
     */
    function isGeolocationSupported() {
        return 'geolocation' in navigator;
    }

    /**
     * Get current position
     */
    async function getCurrentPosition() {
        return new Promise((resolve, reject) => {
            if (!isGeolocationSupported()) {
                reject(new Error('Geolocation not supported'));
                return;
            }

            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const { latitude, longitude, accuracy } = position.coords;
                    userLocation = { latitude, longitude, accuracy };
                    resolve(userLocation);
                },
                (error) => {
                    console.error('[Map] Geolocation error:', error);

                    let message;
                    switch (error.code) {
                        case error.PERMISSION_DENIED:
                            message = 'Location permission denied';
                            break;
                        case error.POSITION_UNAVAILABLE:
                            message = 'Location unavailable';
                            break;
                        case error.TIMEOUT:
                            message = 'Location request timed out';
                            break;
                        default:
                            message = 'Location error';
                    }

                    reject(new Error(message));
                },
                {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 0
                }
            );
        });
    }

    /**
     * Start watching user position
     */
    function startTracking(callback) {
        if (!isGeolocationSupported()) {
            console.error('[Map] Geolocation not supported');
            return;
        }

        if (isTracking) {
            console.log('[Map] Already tracking');
            return;
        }

        onLocationUpdateCallback = callback;

        watchId = navigator.geolocation.watchPosition(
            (position) => {
                const { latitude, longitude, accuracy } = position.coords;
                userLocation = { latitude, longitude, accuracy };

                // Update user marker
                updateUserMarker(latitude, longitude);

                // Notify callback
                if (onLocationUpdateCallback) {
                    onLocationUpdateCallback(userLocation);
                }
            },
            (error) => {
                console.error('[Map] Watch position error:', error);
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 5000
            }
        );

        isTracking = true;
        console.log('[Map] Location tracking started');
    }

    /**
     * Stop watching user position
     */
    function stopTracking() {
        if (watchId !== null) {
            navigator.geolocation.clearWatch(watchId);
            watchId = null;
        }
        isTracking = false;
        console.log('[Map] Location tracking stopped');
    }

    /**
     * Update user marker on map
     */
    function updateUserMarker(lat, lng) {
        if (!map) return;

        if (userMarker) {
            userMarker.setLatLng([lat, lng]);
        } else {
            userMarker = L.marker([lat, lng], {
                icon: markerIcons.user,
                zIndexOffset: 1000
            }).addTo(map);

            userMarker.bindPopup('<strong>Your Location</strong>');
        }
    }

    /**
     * Center map on user location
     */
    async function centerOnUser(flyTo = true) {
        try {
            const location = userLocation || await getCurrentPosition();

            if (map && location) {
                if (flyTo) {
                    map.flyTo([location.latitude, location.longitude], DEFAULT_ZOOM, {
                        duration: 1
                    });
                } else {
                    map.setView([location.latitude, location.longitude], DEFAULT_ZOOM);
                }

                updateUserMarker(location.latitude, location.longitude);
            }

            return location;
        } catch (error) {
            console.error('[Map] Failed to center on user:', error);
            throw error;
        }
    }

    /**
     * Add a pothole marker to the map
     */
    function addPotholeMarker(pothole) {
        if (!map) return null;

        const { id, latitude, longitude, date, confidence, image } = pothole;

        // Determine if this is a new pothole (today)
        const today = new Date().toISOString().split('T')[0];
        const isNew = date === today;

        // Create marker
        const marker = L.marker([latitude, longitude], {
            icon: isNew ? markerIcons.potholeNew : markerIcons.pothole
        }).addTo(map);

        // Create popup content
        const popupContent = `
            <div style="min-width: 150px;">
                ${image ? `<img src="${image}" style="width: 100%; border-radius: 8px; margin-bottom: 8px;" alt="Pothole">` : ''}
                <strong>Pothole #${id}</strong><br>
                <small>Confidence: ${Math.round(confidence)}%</small><br>
                <small>Detected: ${new Date(pothole.timestamp).toLocaleString()}</small><br>
                <button onclick="window.navigateToPothole(${latitude}, ${longitude})" 
                    style="margin-top: 8px; padding: 4px 8px; background: #6366f1; color: white; border: none; border-radius: 4px; cursor: pointer;">
                    Navigate 🧭
                </button>
            </div>
        `;

        marker.bindPopup(popupContent);

        // Store reference
        marker._potholeId = id;
        potholeMarkers.push(marker);

        return marker;
    }

    /**
     * Remove a pothole marker from the map
     */
    function removePotholeMarker(potholeId) {
        const index = potholeMarkers.findIndex(m => m._potholeId === potholeId);

        if (index !== -1) {
            const marker = potholeMarkers[index];
            map.removeLayer(marker);
            potholeMarkers.splice(index, 1);
        }
    }

    /**
     * Load all pothole markers from storage
     */
    async function loadPotholeMarkers(potholes) {
        // Clear existing markers
        clearPotholeMarkers();

        // Add new markers
        potholes.forEach(pothole => {
            addPotholeMarker(pothole);
        });

        console.log('[Map] Loaded', potholes.length, 'pothole markers');
    }

    /**
     * Clear all pothole markers
     */
    function clearPotholeMarkers() {
        potholeMarkers.forEach(marker => {
            map.removeLayer(marker);
        });
        potholeMarkers = [];
    }

    /**
     * Fit map to show all markers
     */
    function fitToMarkers() {
        if (!map || potholeMarkers.length === 0) return;

        const allMarkers = [...potholeMarkers];
        if (userMarker) {
            allMarkers.push(userMarker);
        }

        const group = L.featureGroup(allMarkers);
        map.fitBounds(group.getBounds(), {
            padding: [50, 50],
            maxZoom: 16
        });
    }

    /**
     * Get user's current location
     */
    function getLocation() {
        return userLocation;
    }

    /**
     * Navigate to coordinates (open in Google Maps)
     */
    function navigateTo(lat, lng) {
        const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
        window.open(url, '_blank');
    }

    /**
     * Invalidate map size (call after container resize)
     */
    function invalidateSize() {
        if (map) {
            setTimeout(() => {
                map.invalidateSize();
            }, 100);
        }
    }

    /**
     * Set map center
     */
    function setCenter(lat, lng, zoom = DEFAULT_ZOOM) {
        if (map) {
            map.setView([lat, lng], zoom);
        }
    }

    /**
     * Get map instance
     */
    function getMap() {
        return map;
    }

    // Global navigate function for popup buttons
    window.navigateToPothole = navigateTo;

    // Public API
    return {
        init,
        isGeolocationSupported,
        getCurrentPosition,
        startTracking,
        stopTracking,
        centerOnUser,
        addPotholeMarker,
        removePotholeMarker,
        loadPotholeMarkers,
        clearPotholeMarkers,
        fitToMarkers,
        getLocation,
        navigateTo,
        invalidateSize,
        setCenter,
        getMap,
        isTracking: () => isTracking
    };
})();

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MapManager;
}
