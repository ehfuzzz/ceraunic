// The weather grid behind points (API.md version 4). NASA POWER serves its daily and hourly weather on the MERRA-2
// grid: cells 0.5 degrees of latitude by 0.625 of longitude, centred on multiples of 0.5 (latitude) and on
// -180 + k x 0.625 (longitude). A point belongs to the cell whose centre is nearest; POWER answers every point in a
// cell with the same record (checked against the service on 2026-11-11, data/live/NOTES.md). A cell's id is
// "c:<centre lat>,<centre lon>", for example c:40.5,-73.75, so two points in one cell are one place and one contract.
//
// Nothing here reads a file or the network, so the public demo build can ship it.

import { fail } from './util.js';

export const CELL = { latStep: 0.5, lonStep: 0.625, widthKm: 50 };

const CELL_ID = /^c:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/;
const COORDS = /^\s*([+-]?\d+(?:\.\d+)?)\s*(?:,|\s)\s*([+-]?\d+(?:\.\d+)?)\s*$/;

// -> { id, lat, lon } of the cell holding a point. The date line: 180 and -180 are one cell, written -180.
export function cellOf(lat, lon) {
  const cellLat = Math.max(-90, Math.min(90, Math.round(lat / CELL.latStep) * CELL.latStep)) + 0;
  let cellLon = -180 + Math.round((lon + 180) / CELL.lonStep) * CELL.lonStep;
  if (cellLon >= 180) cellLon -= 360;
  cellLon += 0;
  return { id: `c:${cellLat},${cellLon}`, lat: cellLat, lon: cellLon };
}

// "c:40.5,-73.75" -> its cell, or null when the text is not the id of a cell centre.
export function cellFromId(id) {
  const m = CELL_ID.exec(String(id ?? ''));
  if (!m) return null;
  const cell = cellOf(Number(m[1]), Number(m[2]));
  return cell.id === id ? cell : null;
}

// "40.71,-74.01" (or with a space) -> { lat, lon }; null when the text is not two numbers; a bad_request when the
// numbers are not a place on Earth.
export function coordsFrom(text) {
  const m = COORDS.exec(String(text ?? ''));
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  if (!(lat >= -90 && lat <= 90) || !(lon >= -180 && lon <= 180)) fail('bad_request', 'Latitude runs from -90 to 90 and longitude from -180 to 180.');
  return { lat, lon };
}

export const cellView = (cell) => ({ lat: cell.lat, lon: cell.lon, widthKm: CELL.widthKm });
export const pointName = (lat, lon) => `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
