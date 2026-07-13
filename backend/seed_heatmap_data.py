import random
from services.heatmap import update_heatmap_cell
from db import get_supabase
from core.logger import get_logger

logger = get_logger("nagarsetu.seed")

# Mumbai bounds
MIN_LAT, MAX_LAT = 18.90, 19.25
MIN_LON, MAX_LON = 72.80, 72.95

def seed_random_heatmap(count=50):
    logger.info(f"Seeding {count} random heatmap cells across Mumbai...")
    
    for _ in range(count):
        lat = random.uniform(MIN_LAT, MAX_LAT)
        lon = random.uniform(MIN_LON, MAX_LON)
        try:
            update_heatmap_cell(lat, lon)
        except Exception as e:
            logger.error(f"Failed to seed cell at ({lat}, {lon}): {e}")

if __name__ == "__main__":
    seed_random_heatmap(100)
    print("Seeding complete.")
