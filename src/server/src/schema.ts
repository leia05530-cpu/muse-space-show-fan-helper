import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const artists = sqliteTable("artists", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  category: text("category").notNull().default("歌手"),
  priority: integer("priority").notNull().default(3),
  note: text("note").notNull().default(""),
  link: text("link").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const shows = sqliteTable("shows", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  artist: text("artist").notNull().default(""),
  title: text("title").notNull(),
  city: text("city").notNull().default(""),
  venue: text("venue").notNull().default(""),
  showAt: text("show_at").notNull().default(""),
  saleAt: text("sale_at").notNull().default(""),
  priceText: text("price_text").notNull().default(""),
  status: text("status", { enum: ["want", "grabbing", "bought", "watched", "missed"] }).notNull().default("want"),
  seat: text("seat").notNull().default(""),
  note: text("note").notNull().default(""),
  checklist: text("checklist").notNull().default("[]"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const watches = sqliteTable("watches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  platform: text("platform").notNull().default(""),
  targetPrice: real("target_price"),
  currentPrice: real("current_price"),
  link: text("link").notNull().default(""),
  status: text("status", { enum: ["watching", "bought", "given_up"] }).notNull().default("watching"),
  note: text("note").notNull().default(""),
  checkedAt: text("checked_at").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const venues = sqliteTable("venues", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  city: text("city").notNull().default(""),
  capacityText: text("capacity_text").notNull().default(""),
  bestZones: text("best_zones").notNull().default(""),
  tips: text("tips").notNull().default(""),
  rating: integer("rating").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const collections = sqliteTable("collections", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  kind: text("kind").notNull().default("周边"),
  artist: text("artist").notNull().default(""),
  acquiredOn: text("acquired_on").notNull().default(""),
  price: real("price"),
  rating: integer("rating").notNull().default(0),
  status: text("status", { enum: ["owned", "wishlist"] }).notNull().default("owned"),
  note: text("note").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
