DROP TABLE IF EXISTS entries;
--> statement-breakpoint
DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
CREATE TABLE artists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '歌手',
  priority INTEGER NOT NULL DEFAULT 3,
  note TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE shows (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  artist TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  venue TEXT NOT NULL DEFAULT '',
  show_at TEXT NOT NULL DEFAULT '',
  sale_at TEXT NOT NULL DEFAULT '',
  price_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'want',
  seat TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  checklist TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE watches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT '',
  target_price REAL,
  current_price REAL,
  link TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'watching',
  note TEXT NOT NULL DEFAULT '',
  checked_at TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE venues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  capacity_text TEXT NOT NULL DEFAULT '',
  best_zones TEXT NOT NULL DEFAULT '',
  tips TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE collections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT '周边',
  artist TEXT NOT NULL DEFAULT '',
  acquired_on TEXT NOT NULL DEFAULT '',
  price REAL,
  rating INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'owned',
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
