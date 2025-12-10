"""
PotholeFinder - Backend Detection Module
Uses OpenCV for pothole detection with image processing
"""

import cv2
import numpy as np
from typing import List, Dict, Any
import base64


class PotholeDetector:
    """
    Pothole detection using computer vision techniques.
    Analyzes road surface images to identify potential potholes.
    """
    
    def __init__(self, sensitivity: int = 5):
        """
        Initialize detector with sensitivity level.
        
        Args:
            sensitivity: 1-10 scale, higher = more sensitive (more detections)
        """
        self.sensitivity = max(1, min(10, sensitivity))
        
        # Threshold mapping based on sensitivity
        self.threshold_map = {
            1: 0.9, 2: 0.85, 3: 0.8, 4: 0.75, 5: 0.7,
            6: 0.65, 7: 0.6, 8: 0.55, 9: 0.5, 10: 0.45
        }
    
    def set_sensitivity(self, value: int):
        """Update detection sensitivity."""
        self.sensitivity = max(1, min(10, value))
    
    def detect_from_base64(self, base64_image: str) -> List[Dict[str, Any]]:
        """
        Detect potholes from a base64 encoded image.
        
        Args:
            base64_image: Base64 encoded image string (with or without data URI prefix)
            
        Returns:
            List of detection dictionaries with bounding boxes and confidence
        """
        try:
            # Remove data URI prefix if present
            if ',' in base64_image:
                base64_image = base64_image.split(',')[1]
            
            # Decode base64 to image
            image_bytes = base64.b64decode(base64_image)
            nparr = np.frombuffer(image_bytes, np.uint8)
            image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            
            if image is None:
                return []
            
            return self.detect(image)
            
        except Exception as e:
            print(f"[Detector] Error processing base64 image: {e}")
            return []
    
    def detect(self, image: np.ndarray) -> List[Dict[str, Any]]:
        """
        Detect potholes in an image.
        
        Args:
            image: OpenCV image (BGR format)
            
        Returns:
            List of detection dictionaries
        """
        if image is None or image.size == 0:
            return []
        
        height, width = image.shape[:2]
        detections = []
        
        # Focus on lower half of image (road surface typically at bottom)
        roi_start_y = height // 3
        roi = image[roi_start_y:, :]
        roi_height = roi.shape[0]
        
        # Convert to grayscale
        gray = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)
        
        # Apply Gaussian blur to reduce noise
        blurred = cv2.GaussianBlur(gray, (5, 5), 0)
        
        # Adaptive thresholding to find dark regions
        thresh = cv2.adaptiveThreshold(
            blurred, 255,
            cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
            cv2.THRESH_BINARY_INV,
            21, 10
        )
        
        # Morphological operations to clean up
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        thresh = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel)
        thresh = cv2.morphologyEx(thresh, cv2.MORPH_OPEN, kernel)
        
        # Find contours
        contours, _ = cv2.findContours(
            thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
        )
        
        # Analyze each contour
        min_area = (width * roi_height) * 0.005  # Minimum 0.5% of ROI area
        max_area = (width * roi_height) * 0.3    # Maximum 30% of ROI area
        
        for contour in contours:
            area = cv2.contourArea(contour)
            
            # Filter by area
            if area < min_area or area > max_area:
                continue
            
            # Get bounding rectangle
            x, y, w, h = cv2.boundingRect(contour)
            
            # Aspect ratio check (potholes are roughly circular/oval)
            aspect_ratio = float(w) / h if h > 0 else 0
            if aspect_ratio < 0.3 or aspect_ratio > 3.0:
                continue
            
            # Calculate confidence based on characteristics
            confidence = self._calculate_confidence(
                roi, gray, x, y, w, h, area, contour
            )
            
            # Apply sensitivity threshold
            threshold = self.threshold_map.get(self.sensitivity, 0.7)
            if confidence >= (1 - threshold):
                # Adjust coordinates to full image
                detections.append({
                    'x': int(x),
                    'y': int(y + roi_start_y),
                    'width': int(w),
                    'height': int(h),
                    'confidence': round(confidence * 100, 1),
                    'area': int(area)
                })
        
        # Sort by confidence and limit results
        detections.sort(key=lambda d: d['confidence'], reverse=True)
        return detections[:10]  # Return top 10 detections
    
    def _calculate_confidence(
        self, roi: np.ndarray, gray: np.ndarray,
        x: int, y: int, w: int, h: int,
        area: float, contour: np.ndarray
    ) -> float:
        """
        Calculate detection confidence based on multiple features.
        """
        scores = []
        
        # 1. Darkness score - potholes appear darker
        region = gray[y:y+h, x:x+w]
        if region.size > 0:
            mean_brightness = np.mean(region)
            darkness_score = 1 - (mean_brightness / 255)
            scores.append(darkness_score * 0.3)
        
        # 2. Texture/variance score - potholes have irregular texture
        if region.size > 0:
            variance = np.var(region)
            variance_score = min(variance / 2000, 1.0)
            scores.append(variance_score * 0.25)
        
        # 3. Circularity score - potholes tend to be circular
        perimeter = cv2.arcLength(contour, True)
        if perimeter > 0:
            circularity = 4 * np.pi * area / (perimeter * perimeter)
            circularity_score = min(circularity, 1.0)
            scores.append(circularity_score * 0.2)
        
        # 4. Edge density score
        edges = cv2.Canny(region, 50, 150) if region.size > 0 else np.array([])
        if edges.size > 0:
            edge_density = np.sum(edges > 0) / edges.size
            edge_score = min(edge_density * 5, 1.0)
            scores.append(edge_score * 0.15)
        
        # 5. Size appropriateness score
        roi_area = roi.shape[0] * roi.shape[1]
        size_ratio = area / roi_area
        if 0.01 <= size_ratio <= 0.15:
            size_score = 1.0 - abs(size_ratio - 0.05) * 10
            scores.append(max(0, size_score) * 0.1)
        
        return sum(scores)


# Singleton instance for the API
_detector_instance = None


def get_detector(sensitivity: int = 5) -> PotholeDetector:
    """Get or create detector instance."""
    global _detector_instance
    if _detector_instance is None:
        _detector_instance = PotholeDetector(sensitivity)
    return _detector_instance
