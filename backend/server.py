"""
PotholeFinder - Backend API Server
FastAPI server for processing pothole detection requests from the web app
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import time

from detector_backend import get_detector, PotholeDetector

# Initialize FastAPI app
app = FastAPI(
    title="PotholeFinder API",
    description="Backend API for pothole detection using computer vision",
    version="1.0.0"
)

# Configure CORS - Allow all origins for phone access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request/Response models
class DetectionRequest(BaseModel):
    """Request model for pothole detection."""
    image: str  # Base64 encoded image
    sensitivity: Optional[int] = 5  # 1-10 scale

class Detection(BaseModel):
    """Single detection result."""
    x: int
    y: int
    width: int
    height: int
    confidence: float
    area: Optional[int] = None

class DetectionResponse(BaseModel):
    """Response model for detection results."""
    success: bool
    detections: List[Detection]
    processing_time_ms: float
    message: Optional[str] = None

class HealthResponse(BaseModel):
    """Health check response."""
    status: str
    version: str
    detector_ready: bool


@app.get("/", response_model=dict)
async def root():
    """Root endpoint - API info."""
    return {
        "name": "PotholeFinder API",
        "version": "1.0.0",
        "endpoints": {
            "detect": "POST /detect - Detect potholes in image",
            "health": "GET /health - Health check",
            "config": "GET /config - Get current configuration"
        }
    }


@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint."""
    detector = get_detector()
    return HealthResponse(
        status="healthy",
        version="1.0.0",
        detector_ready=detector is not None
    )


@app.post("/detect", response_model=DetectionResponse)
async def detect_potholes(request: DetectionRequest):
    """
    Detect potholes in the provided image.
    
    Args:
        request: DetectionRequest with base64 image and optional sensitivity
        
    Returns:
        DetectionResponse with detection results
    """
    start_time = time.time()
    
    try:
        # Validate image data
        if not request.image:
            raise HTTPException(status_code=400, detail="No image data provided")
        
        # Get detector with specified sensitivity
        detector = get_detector(request.sensitivity or 5)
        detector.set_sensitivity(request.sensitivity or 5)
        
        # Run detection
        detections = detector.detect_from_base64(request.image)
        
        # Calculate processing time
        processing_time = (time.time() - start_time) * 1000
        
        return DetectionResponse(
            success=True,
            detections=[Detection(**d) for d in detections],
            processing_time_ms=round(processing_time, 2),
            message=f"Found {len(detections)} potential pothole(s)"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        processing_time = (time.time() - start_time) * 1000
        return DetectionResponse(
            success=False,
            detections=[],
            processing_time_ms=round(processing_time, 2),
            message=f"Detection error: {str(e)}"
        )


@app.get("/config")
async def get_config():
    """Get current server configuration."""
    return {
        "max_image_size_mb": 10,
        "supported_formats": ["jpeg", "jpg", "png", "webp"],
        "default_sensitivity": 5,
        "sensitivity_range": {"min": 1, "max": 10}
    }


# Run with: uvicorn server:app --host 0.0.0.0 --port 8000 --reload
if __name__ == "__main__":
    import uvicorn
    print("=" * 50)
    print("  PotholeFinder Backend Server")
    print("=" * 50)
    print("\n  Starting server on http://0.0.0.0:8000")
    print("  API docs available at http://localhost:8000/docs")
    print("\n  Press Ctrl+C to stop\n")
    print("=" * 50)
    uvicorn.run(app, host="0.0.0.0", port=8000)
