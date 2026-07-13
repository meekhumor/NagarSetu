from datetime import datetime
from core.logger import get_logger

logger = get_logger("nagarsetu.weather")

def get_weather_data() -> dict:
    """
    Returns weather risk multiplier and description.
    """
    month = datetime.now().month
    # Monsoon: June (6), July (7), August (8), September (9)
    if month in (6, 7, 8, 9):
        return {"risk": 1.5, "desc": "Monsoon Active (Storm Surge Risk)"}
    
    return {"risk": 1.0, "desc": "Dry Season (Clear Skies)"}
