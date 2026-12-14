-- CampusNav additive migration 001
-- Safe for repeated use: creates only missing tables and preserves Admin Block seed records.

USE campusnav;

CREATE TABLE IF NOT EXISTS buildings (
  id VARCHAR(16) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  short_name VARCHAR(16) NOT NULL,
  building_type VARCHAR(20) NOT NULL,
  verification_status VARCHAR(20) NOT NULL DEFAULT 'provisional',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS outdoor_nodes (
  id VARCHAR(40) PRIMARY KEY,
  kind VARCHAR(24) NOT NULL,
  name VARCHAR(100) NOT NULL,
  schematic_x DECIMAL(9,3),
  schematic_y DECIMAL(9,3),
  latitude DECIMAL(10,7),
  longitude DECIMAL(10,7),
  verification_status VARCHAR(20) NOT NULL DEFAULT 'provisional',
  building_id VARCHAR(16),
  floor_id VARCHAR(8),
  INDEX idx_outdoor_kind (kind),
  INDEX idx_outdoor_building (building_id),
  CONSTRAINT fk_outdoor_building FOREIGN KEY (building_id) REFERENCES buildings(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS outdoor_edges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  from_id VARCHAR(40) NOT NULL,
  to_id VARCHAR(40) NOT NULL,
  distance DECIMAL(9,2) NOT NULL,
  edge_type VARCHAR(20) NOT NULL DEFAULT 'pedestrian',
  `accessible` TINYINT(1) NOT NULL DEFAULT 1,
  verification_status VARCHAR(20) NOT NULL DEFAULT 'provisional',
  INDEX idx_outdoor_edges_from (from_id),
  INDEX idx_outdoor_edges_to (to_id),
  CONSTRAINT fk_outdoor_edges_from FOREIGN KEY (from_id) REFERENCES outdoor_nodes(id),
  CONSTRAINT fk_outdoor_edges_to FOREIGN KEY (to_id) REFERENCES outdoor_nodes(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS building_entrances (
  id VARCHAR(40) PRIMARY KEY,
  building_id VARCHAR(16) NOT NULL,
  floor_id VARCHAR(8),
  indoor_node_id VARCHAR(40),
  outdoor_node_id VARCHAR(40) NOT NULL,
  name VARCHAR(100) NOT NULL,
  verification_status VARCHAR(20) NOT NULL DEFAULT 'provisional',
  INDEX idx_building_entrances_building (building_id),
  CONSTRAINT fk_building_entrance_building FOREIGN KEY (building_id) REFERENCES buildings(id),
  CONSTRAINT fk_building_entrance_outdoor FOREIGN KEY (outdoor_node_id) REFERENCES outdoor_nodes(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS navigation_edges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  from_id VARCHAR(40) NOT NULL,
  to_id VARCHAR(40) NOT NULL,
  distance DECIMAL(9,2) NOT NULL,
  type VARCHAR(20) NOT NULL,
  step_free TINYINT(1) NOT NULL DEFAULT 1,
  building_id VARCHAR(16),
  floor_id VARCHAR(8),
  verification_status VARCHAR(20) NOT NULL DEFAULT 'provisional',
  INDEX idx_navigation_edges_from (from_id),
  INDEX idx_navigation_edges_to (to_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gps_control_points (
  id VARCHAR(40) PRIMARY KEY,
  location_name VARCHAR(100) NOT NULL,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  outdoor_node_id VARCHAR(40),
  accuracy_m DECIMAL(8,2),
  heading_deg DECIMAL(6,2),
  verification_status VARCHAR(20) NOT NULL DEFAULT 'surveyed',
  recorded_at TIMESTAMP NULL,
  notes VARCHAR(255)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS wifi_access_points (
  bssid VARCHAR(17) PRIMARY KEY,
  ssid VARCHAR(100),
  building_id VARCHAR(16),
  floor_id VARCHAR(8),
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  verification_status VARCHAR(20) NOT NULL DEFAULT 'unverified',
  INDEX idx_wifi_floor (floor_id),
  INDEX idx_wifi_building (building_id),
  CONSTRAINT fk_wifi_building FOREIGN KEY (building_id) REFERENCES buildings(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS wifi_reference_points (
  id VARCHAR(40) PRIMARY KEY,
  building_id VARCHAR(16) NOT NULL,
  floor_id VARCHAR(8) NOT NULL,
  node_id VARCHAR(40),
  name VARCHAR(100) NOT NULL,
  indoor_x DECIMAL(9,3),
  indoor_y DECIMAL(9,3),
  verification_status VARCHAR(20) NOT NULL DEFAULT 'calibration',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_wifi_ref_building_floor (building_id, floor_id),
  CONSTRAINT fk_wifi_ref_building FOREIGN KEY (building_id) REFERENCES buildings(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS wifi_measurements (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  reference_point_id VARCHAR(40) NOT NULL,
  bssid VARCHAR(17) NOT NULL,
  rssi INT NOT NULL,
  frequency_mhz INT,
  scanned_at TIMESTAMP NOT NULL,
  synthetic TINYINT(1) NOT NULL DEFAULT 0,
  INDEX idx_wifi_measurements_ref_bssid (reference_point_id, bssid),
  INDEX idx_wifi_measurements_scanned (scanned_at),
  CONSTRAINT fk_wifi_measurement_ref FOREIGN KEY (reference_point_id) REFERENCES wifi_reference_points(id),
  CONSTRAINT fk_wifi_measurement_bssid FOREIGN KEY (bssid) REFERENCES wifi_access_points(bssid)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS qr_checkpoints_v2 (
  id VARCHAR(40) PRIMARY KEY,
  node_id VARCHAR(40),
  outdoor_node_id VARCHAR(40),
  public_url VARCHAR(255) NOT NULL,
  label VARCHAR(120) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_qr_v2_node (node_id),
  INDEX idx_qr_v2_outdoor (outdoor_node_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS positioning_sessions (
  id VARCHAR(64) PRIMARY KEY,
  pairing_token_hash CHAR(64) NOT NULL,
  mode VARCHAR(20) NOT NULL DEFAULT 'UNKNOWN',
  reference_point_id VARCHAR(40),
  last_position JSON,
  expires_at TIMESTAMP NOT NULL,
  last_seen_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_positioning_session_expiry (expires_at)
) ENGINE=InnoDB;
