# PotholeFinder - Remote Detection Setup

Use your phone camera to detect potholes with AI processing on your computer!

## 🏗️ Architecture

```
📱 Phone Browser         🌐 GitHub Pages         💻 Your Computer
   (Camera)         →    (Web App Frontend)  →    (Python Backend)
                              ↓                        ↓
                         ngrok tunnel  ←←←←←←←  Detection API
```

## 🚀 Quick Start

### Step 1: Install Dependencies

```bash
cd "d:\python project\path hole\backend"
pip install -r requirements.txt
```

### Step 2: Start the Backend Server

**Option A: Using the batch script**
```
Double-click: backend\start_backend.bat
```

**Option B: Manually**
```bash
cd backend
python -m uvicorn server:app --host 0.0.0.0 --port 8000
```

The server will start at `http://localhost:8000`

### Step 3: Expose Backend with ngrok

1. **Install ngrok** (if not already installed):
   - Download from: https://ngrok.com/download
   - Or use: `choco install ngrok` (Windows)

2. **Sign up for free account** at https://ngrok.com

3. **Authenticate ngrok**:
   ```bash
   ngrok config add-authtoken YOUR_AUTH_TOKEN
   ```

4. **Start the tunnel**:
   ```bash
   ngrok http 8000
   ```
   
   Or use: `backend\start_ngrok.bat`

5. **Copy the HTTPS URL** (e.g., `https://abc123xyz.ngrok.io`)

### Step 4: Deploy to GitHub Pages

Your app is already set up at: https://github.com/shiyan0x/pathhole

1. **Push your changes**:
   ```bash
   cd "d:\python project\path hole"
   git add .
   git commit -m "Add remote detection support"
   git push origin main
   ```

2. **Enable GitHub Pages**:
   - Go to repository Settings → Pages
   - Source: Deploy from branch
   - Branch: `main` / `(root)`
   - Save

3. Your app will be live at: `https://shiyan0x.github.io/pathhole/`

### Step 5: Connect Phone to Backend

1. **Open the app on your phone**:
   - Navigate to `https://shiyan0x.github.io/pathhole/`
   - Allow camera and location permissions

2. **Configure backend**:
   - Tap the ⚙️ Settings tab
   - Find "Backend Server" section
   - Paste your ngrok URL (e.g., `https://abc123xyz.ngrok.io`)
   - Tap "Test" to verify connection
   - Status should show "Connected" ✅

3. **Start scanning!**:
   - Go to the Scan tab
   - Point camera at road surface
   - Potholes will be detected and saved automatically

## 📁 Project Structure

```
path hole/
├── index.html              # Main PWA app
├── manifest.json           # PWA manifest
├── sw.js                   # Service worker
├── css/
│   └── styles.css          # App styles
├── js/
│   ├── app.js              # Main app logic
│   ├── camera.js           # Camera handling
│   ├── config.js           # Configuration (NEW)
│   ├── detector.js         # Detection logic (Updated)
│   ├── map.js              # Map functionality
│   └── storage.js          # Local storage
├── icons/                  # App icons
└── backend/                # Python backend (NEW)
    ├── server.py           # FastAPI server
    ├── detector_backend.py # OpenCV detection
    ├── requirements.txt    # Python dependencies
    ├── start_backend.bat   # Start server script
    └── start_ngrok.bat     # Start ngrok script
```

## 🔧 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | API info |
| `/health` | GET | Health check |
| `/detect` | POST | Detect potholes in image |
| `/config` | GET | Server configuration |

### Detection Request

```json
POST /detect
{
    "image": "data:image/jpeg;base64,/9j/4AAQ...",
    "sensitivity": 5
}
```

### Detection Response

```json
{
    "success": true,
    "detections": [
        {
            "x": 100,
            "y": 200,
            "width": 150,
            "height": 120,
            "confidence": 85.5
        }
    ],
    "processing_time_ms": 45.2,
    "message": "Found 1 potential pothole(s)"
}
```

## ⚠️ Important Notes

1. **HTTPS Required**: The web app must be served over HTTPS for camera access. GitHub Pages provides this automatically.

2. **ngrok URL Changes**: Free ngrok accounts get a new URL each session. You'll need to update the backend URL in app settings each time.

3. **Same WiFi Not Required**: Since ngrok provides a public URL, your phone doesn't need to be on the same WiFi as your computer.

4. **Fallback Detection**: If the backend is unavailable, the app automatically falls back to local (browser-based) detection.

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| "Not Connected" status | Check ngrok is running and URL is correct |
| Camera not working | Ensure HTTPS and camera permissions granted |
| Slow detection | Check your internet connection speed |
| Backend error 500 | Check Python console for errors |

## 📱 Testing

1. **Check backend is running**:
   ```bash
   curl http://localhost:8000/health
   ```

2. **Check ngrok tunnel**:
   ```bash
   curl https://YOUR-NGROK-URL.ngrok.io/health
   ```

3. **Test detection** (with sample image):
   - Open `http://localhost:8000/docs` for Swagger UI
   - Try the `/detect` endpoint

## 🎉 Success!

Once connected, your phone will:
- ✅ Capture road images via camera
- ✅ Send them to your computer for AI processing
- ✅ Display detection results in real-time
- ✅ Save pothole locations with GPS coordinates
- ✅ Show all potholes on an interactive map
