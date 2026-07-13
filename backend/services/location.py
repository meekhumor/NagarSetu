from PIL import Image
import io
from typing import Optional

def extract_exif_gps(image_bytes: bytes) -> tuple[Optional[float], Optional[float]]:
    """
    Extracts GPS coordinates from image EXIF metadata using Pillow.
    Returns (lat, lon) or (None, None) if not present or invalid.
    """
    try:
        img = Image.open(io.BytesIO(image_bytes))
        
        # Ensure we have an EXIF dict
        if not hasattr(img, '_getexif') or img._getexif() is None:
            return None, None
            
        exif = img._getexif()
        
        # 34853 is the EXIF tag ID for GPSInfo
        gps_info = exif.get(34853)
        if not gps_info:
            return None, None

        def convert_to_degrees(value):
            # Pillow sometimes returns IFDRational objects which can be float-cast, 
            # or tuples if old versions
            d = float(value[0])
            m = float(value[1])
            s = float(value[2])
            return d + (m / 60.0) + (s / 3600.0)

        if 2 not in gps_info or 4 not in gps_info:
            return None, None

        lat = convert_to_degrees(gps_info[2])
        if gps_info.get(1) != 'N':
            lat = -lat
            
        lon = convert_to_degrees(gps_info[4])
        if gps_info.get(3) != 'E':
            lon = -lon
            
        return lat, lon
    except Exception as e:
        print(f"Error extracting EXIF: {e}")
        return None, None


def resolve_location(
    image_bytes: bytes,
    device_lat: Optional[float],
    device_lon: Optional[float],
    manual_lat: Optional[float] = None,
    manual_lon: Optional[float] = None,
) -> tuple[float, float, str]:
    """
    Returns the most reliable (lat, lon, source) from available inputs.

    Priority order (highest → lowest):
      1. manual_lat / manual_lon  — explicit user pin-drop (LOC-01)
      2. EXIF GPS from image metadata
      3. Device GPS (HTML5 navigator.geolocation)

    Raises ValueError if no location data is available at all.
    """
    # 1. Manual pin overrides everything
    if manual_lat is not None and manual_lon is not None:
        return float(manual_lat), float(manual_lon), "manual"

    # 2. EXIF GPS from image
    exif_lat, exif_lon = extract_exif_gps(image_bytes)
    if exif_lat is not None and exif_lon is not None:
        return exif_lat, exif_lon, "exif"
        
    # 3. Device GPS fallback
    if device_lat is not None and device_lon is not None:
        return device_lat, device_lon, "device"
        
    raise ValueError(
        "No location data available. "
        "Image lacks EXIF tags and no device coordinates were provided."
    )

