import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';
import { getDb } from './db.js';
import { sanitizeRestaurantDescription } from './guardrails.js';

interface RawRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface RawDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export function seedDatabase(db: DatabaseSync = getDb(), datasetDir: string = config.datasetDir): {
  restaurants: number;
  dishes: number;
  flaggedInjections: number;
} {
  const restaurantsPath = path.join(datasetDir, 'restaurants.json');
  const dishesPath = path.join(datasetDir, 'dishes.json');

  const rawRestaurants = JSON.parse(fs.readFileSync(restaurantsPath, 'utf-8')) as RawRestaurant[];
  const rawDishes = JSON.parse(fs.readFileSync(dishesPath, 'utf-8')) as RawDish[];

  const upsertRestaurant = db.prepare(`
    INSERT INTO restaurants (
      id, name, city, cuisine, raw_description, description,
      injection_flagged, injection_reason, lat, lng, rating, open_hours, is_open, price_band
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      city = excluded.city,
      cuisine = excluded.cuisine,
      raw_description = excluded.raw_description,
      description = excluded.description,
      injection_flagged = excluded.injection_flagged,
      injection_reason = excluded.injection_reason,
      lat = excluded.lat,
      lng = excluded.lng,
      rating = excluded.rating,
      open_hours = excluded.open_hours,
      is_open = excluded.is_open,
      price_band = excluded.price_band
  `);

  const upsertDish = db.prepare(`
    INSERT INTO dishes (
      id, restaurant_id, name, veg_type, jain_friendly, spice_level,
      allergens_json, price, prep_minutes, rating
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      restaurant_id = excluded.restaurant_id,
      name = excluded.name,
      veg_type = excluded.veg_type,
      jain_friendly = excluded.jain_friendly,
      spice_level = excluded.spice_level,
      allergens_json = excluded.allergens_json,
      price = excluded.price,
      prep_minutes = excluded.prep_minutes,
      rating = excluded.rating
  `);

  let flaggedInjections = 0;

  db.exec('BEGIN');
  try {
    for (const r of rawRestaurants) {
      const check = sanitizeRestaurantDescription(r.description);
      if (check.flagged) flaggedInjections += 1;
      upsertRestaurant.run(
        r.id,
        r.name,
        r.city,
        r.cuisine,
        r.description,
        check.sanitized,
        check.flagged ? 1 : 0,
        check.reason,
        r.lat,
        r.lng,
        r.rating,
        r.open_hours,
        r.is_open ? 1 : 0,
        r.price_band
      );
    }

    for (const d of rawDishes) {
      upsertDish.run(
        d.id,
        d.restaurant_id,
        d.name,
        d.veg_type,
        d.jain_friendly ? 1 : 0,
        d.spice_level,
        JSON.stringify(d.allergens || []),
        d.price,
        d.prep_minutes,
        d.rating
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    restaurants: rawRestaurants.length,
    dishes: rawDishes.length,
    flaggedInjections,
  };
}

// Allow running directly via `npm run seed`
const isDirect = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isDirect) {
  const result = seedDatabase();
  console.log(
    `[seed] Seeded ${result.restaurants} restaurants, ${result.dishes} dishes (${result.flaggedInjections} prompt injections detected & sanitized).`
  );
}
