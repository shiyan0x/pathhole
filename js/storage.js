/**
 * PotholeFinder - Storage Module
 * Handles IndexedDB operations for storing pothole data
 */

const StorageManager = (function () {
    const DB_NAME = 'PotholeFinderDB';
    const DB_VERSION = 1;
    const STORE_NAME = 'potholes';
    const SETTINGS_STORE = 'settings';

    let db = null;

    /**
     * Initialize the database
     */
    async function init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = () => {
                console.error('[Storage] Failed to open database:', request.error);
                reject(request.error);
            };

            request.onsuccess = () => {
                db = request.result;
                console.log('[Storage] Database initialized');
                resolve(db);
            };

            request.onupgradeneeded = (event) => {
                const database = event.target.result;

                // Create potholes store
                if (!database.objectStoreNames.contains(STORE_NAME)) {
                    const store = database.createObjectStore(STORE_NAME, {
                        keyPath: 'id',
                        autoIncrement: true
                    });

                    // Create indexes for querying
                    store.createIndex('timestamp', 'timestamp', { unique: false });
                    store.createIndex('latitude', 'latitude', { unique: false });
                    store.createIndex('longitude', 'longitude', { unique: false });
                    store.createIndex('date', 'date', { unique: false });

                    console.log('[Storage] Potholes store created');
                }

                // Create settings store
                if (!database.objectStoreNames.contains(SETTINGS_STORE)) {
                    database.createObjectStore(SETTINGS_STORE, { keyPath: 'key' });
                    console.log('[Storage] Settings store created');
                }
            };
        });
    }

    /**
     * Add a new pothole record
     */
    async function addPothole(pothole) {
        return new Promise((resolve, reject) => {
            if (!db) {
                reject(new Error('Database not initialized'));
                return;
            }

            const transaction = db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);

            const record = {
                ...pothole,
                timestamp: Date.now(),
                date: new Date().toISOString().split('T')[0]
            };

            const request = store.add(record);

            request.onsuccess = () => {
                record.id = request.result;
                console.log('[Storage] Pothole added:', record.id);
                resolve(record);
            };

            request.onerror = () => {
                console.error('[Storage] Failed to add pothole:', request.error);
                reject(request.error);
            };
        });
    }

    /**
     * Get all potholes
     */
    async function getAllPotholes() {
        return new Promise((resolve, reject) => {
            if (!db) {
                reject(new Error('Database not initialized'));
                return;
            }

            const transaction = db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.getAll();

            request.onsuccess = () => {
                // Sort by timestamp descending (newest first)
                const potholes = request.result.sort((a, b) => b.timestamp - a.timestamp);
                resolve(potholes);
            };

            request.onerror = () => {
                console.error('[Storage] Failed to get potholes:', request.error);
                reject(request.error);
            };
        });
    }

    /**
     * Get pothole by ID
     */
    async function getPothole(id) {
        return new Promise((resolve, reject) => {
            if (!db) {
                reject(new Error('Database not initialized'));
                return;
            }

            const transaction = db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.get(id);

            request.onsuccess = () => {
                resolve(request.result);
            };

            request.onerror = () => {
                reject(request.error);
            };
        });
    }

    /**
     * Delete a pothole
     */
    async function deletePothole(id) {
        return new Promise((resolve, reject) => {
            if (!db) {
                reject(new Error('Database not initialized'));
                return;
            }

            const transaction = db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.delete(id);

            request.onsuccess = () => {
                console.log('[Storage] Pothole deleted:', id);
                resolve(true);
            };

            request.onerror = () => {
                reject(request.error);
            };
        });
    }

    /**
     * Clear all potholes
     */
    async function clearAll() {
        return new Promise((resolve, reject) => {
            if (!db) {
                reject(new Error('Database not initialized'));
                return;
            }

            const transaction = db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.clear();

            request.onsuccess = () => {
                console.log('[Storage] All potholes cleared');
                resolve(true);
            };

            request.onerror = () => {
                reject(request.error);
            };
        });
    }

    /**
     * Get today's potholes count
     */
    async function getTodayCount() {
        const potholes = await getAllPotholes();
        const today = new Date().toISOString().split('T')[0];
        return potholes.filter(p => p.date === today).length;
    }

    /**
     * Get total potholes count
     */
    async function getTotalCount() {
        const potholes = await getAllPotholes();
        return potholes.length;
    }

    /**
     * Save a setting
     */
    async function saveSetting(key, value) {
        return new Promise((resolve, reject) => {
            if (!db) {
                reject(new Error('Database not initialized'));
                return;
            }

            const transaction = db.transaction([SETTINGS_STORE], 'readwrite');
            const store = transaction.objectStore(SETTINGS_STORE);
            const request = store.put({ key, value });

            request.onsuccess = () => {
                resolve(true);
            };

            request.onerror = () => {
                reject(request.error);
            };
        });
    }

    /**
     * Get a setting
     */
    async function getSetting(key, defaultValue = null) {
        return new Promise((resolve, reject) => {
            if (!db) {
                resolve(defaultValue);
                return;
            }

            const transaction = db.transaction([SETTINGS_STORE], 'readonly');
            const store = transaction.objectStore(SETTINGS_STORE);
            const request = store.get(key);

            request.onsuccess = () => {
                resolve(request.result?.value ?? defaultValue);
            };

            request.onerror = () => {
                resolve(defaultValue);
            };
        });
    }

    /**
     * Export all data as JSON
     */
    async function exportData() {
        const potholes = await getAllPotholes();
        const data = {
            version: '1.0',
            exportDate: new Date().toISOString(),
            potholes: potholes
        };

        return JSON.stringify(data, null, 2);
    }

    /**
     * Import data from JSON
     */
    async function importData(jsonString) {
        try {
            const data = JSON.parse(jsonString);

            if (!data.potholes || !Array.isArray(data.potholes)) {
                throw new Error('Invalid data format');
            }

            const transaction = db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);

            let imported = 0;
            for (const pothole of data.potholes) {
                // Remove ID to let database assign new ones
                const { id, ...potholeData } = pothole;
                store.add(potholeData);
                imported++;
            }

            return imported;
        } catch (error) {
            console.error('[Storage] Import failed:', error);
            throw error;
        }
    }

    /**
     * Generate shareable link for a pothole
     */
    function generateShareLink(pothole) {
        const { latitude, longitude } = pothole;
        // Generate Google Maps link
        return `https://www.google.com/maps?q=${latitude},${longitude}`;
    }

    // Public API
    return {
        init,
        addPothole,
        getAllPotholes,
        getPothole,
        deletePothole,
        clearAll,
        getTodayCount,
        getTotalCount,
        saveSetting,
        getSetting,
        exportData,
        importData,
        generateShareLink
    };
})();

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
    module.exports = StorageManager;
}
