-- CampusNav MySQL schema (MySQL 8 / MariaDB 10.5+)
CREATE DATABASE IF NOT EXISTS campusnav CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE campusnav;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS qr_checkpoints, beacons, people, edges, floor_shapes, rooms, nodes, floors;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE floors (
  id          VARCHAR(8)  PRIMARY KEY,
  name        VARCHAR(40) NOT NULL,
  short_name  VARCHAR(4)  NOT NULL,
  dept        VARCHAR(60),
  width       INT NOT NULL,           -- drawing size (SVG units)
  height      INT NOT NULL,
  font_size   INT NOT NULL,           -- label size used when drawing this floor
  map_image   VARCHAR(180) NULL,
  sort_order  INT NOT NULL            -- 0 = lowest floor
) ENGINE=InnoDB;

-- walkable points: room doors, corridor waypoints, stairs, lifts
CREATE TABLE nodes (
  id        VARCHAR(40) PRIMARY KEY,
  floor_id  VARCHAR(8)  NOT NULL,
  x         DECIMAL(8,2) NOT NULL,
  y         DECIMAL(8,2) NOT NULL,
  name      VARCHAR(80),               -- set for doors / stairs / lift / entrance
  kind      VARCHAR(20),
  via       VARCHAR(60),               -- corridor or hall the point lies in (for directions)
  via_type  VARCHAR(12),
  INDEX idx_nodes_floor (floor_id),
  CONSTRAINT fk_nodes_floor FOREIGN KEY (floor_id) REFERENCES floors(id)
) ENGINE=InnoDB;

CREATE TABLE rooms (
  id        VARCHAR(40) PRIMARY KEY,
  name      VARCHAR(80) NOT NULL,
  number    VARCHAR(10) NOT NULL DEFAULT '',
  floor_id  VARCHAR(8)  NOT NULL,
  node_id   VARCHAR(40) NOT NULL,      -- the door node used as destination
  kind      VARCHAR(20),               -- classroom, room, washroom, stairs, lift
  dept      VARCHAR(60),
  alias     VARCHAR(80) NOT NULL DEFAULT '',   -- extra search words (toilet, elevator ...)
  INDEX idx_rooms_floor (floor_id),
  CONSTRAINT fk_rooms_floor FOREIGN KEY (floor_id) REFERENCES floors(id),
  CONSTRAINT fk_rooms_node  FOREIGN KEY (node_id)  REFERENCES nodes(id)
) ENGINE=InnoDB;

-- the digital map: every rectangle / polygon / curve that is drawn
CREATE TABLE floor_shapes (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  floor_id  VARCHAR(8) NOT NULL,
  seq       INT NOT NULL,              -- draw order
  type      ENUM('hall','corridor','room','washroom','stairs','lift','balcony') NOT NULL,
  label     VARCHAR(80) NOT NULL DEFAULT '',
  x DECIMAL(8,2), y DECIMAL(8,2), w DECIMAL(8,2), h DECIMAL(8,2),   -- rectangles
  points    JSON,                      -- polygons: [[x,y],...]
  path_d    VARCHAR(255),              -- curves: SVG path
  label_x   DECIMAL(8,2) NOT NULL,
  label_y   DECIMAL(8,2) NOT NULL,
  room_id   VARCHAR(40),
  INDEX idx_shapes_floor (floor_id, seq),
  CONSTRAINT fk_shapes_floor FOREIGN KEY (floor_id) REFERENCES floors(id),
  CONSTRAINT fk_shapes_room  FOREIGN KEY (room_id)  REFERENCES rooms(id)
) ENGINE=InnoDB;

-- walkable connections; distance in metres; type walk | stairs | lift
CREATE TABLE edges (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  from_id    VARCHAR(40) NOT NULL,
  to_id      VARCHAR(40) NOT NULL,
  distance   DECIMAL(7,1) NOT NULL,
  type       ENUM('walk','stairs','lift') NOT NULL,
  step_free  TINYINT(1) NOT NULL,   -- 1 = usable without stairs (walk paths, lifts)
  CONSTRAINT chk_edge_distance CHECK (distance >= 0),
  CONSTRAINT fk_edges_from FOREIGN KEY (from_id) REFERENCES nodes(id),
  CONSTRAINT fk_edges_to   FOREIGN KEY (to_id)   REFERENCES nodes(id)
) ENGINE=InnoDB;

CREATE TABLE people (
  id       VARCHAR(30) PRIMARY KEY,
  name     VARCHAR(80) NOT NULL,
  role     VARCHAR(80) NOT NULL,
  room_id  VARCHAR(40) NOT NULL,
  email    VARCHAR(80),
  CONSTRAINT fk_people_room FOREIGN KEY (room_id) REFERENCES rooms(id)
) ENGINE=InnoDB;

CREATE TABLE beacons (
  id       VARCHAR(40) PRIMARY KEY,    -- BLE beacon id (placeholders until real beacons are installed)
  node_id  VARCHAR(40) NOT NULL,
  CONSTRAINT fk_beacons_node FOREIGN KEY (node_id) REFERENCES nodes(id)
) ENGINE=InnoDB;

CREATE TABLE qr_checkpoints (
  node_id  VARCHAR(40) PRIMARY KEY,
  url      VARCHAR(200) NOT NULL,
  CONSTRAINT fk_qr_node FOREIGN KEY (node_id) REFERENCES nodes(id)
) ENGINE=InnoDB;
