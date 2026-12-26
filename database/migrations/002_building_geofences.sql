-- Add optional surveyed geographic boundaries without changing existing building records.
USE campusnav;

CREATE TABLE IF NOT EXISTS building_geofences (
  building_id VARCHAR(16) PRIMARY KEY,
  boundary JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_building_geofence_building FOREIGN KEY (building_id) REFERENCES buildings(id)
) ENGINE=InnoDB;
