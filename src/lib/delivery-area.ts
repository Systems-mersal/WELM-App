/**
 * Branch delivery areas drawn in Tajeer Plus, as GeoJSON. Positions are
 * [longitude, latitude]. The server makes the final check when the booking
 * is sent; the app uses the same rule so the customer sees it first.
 */
export type GeoPosition = [number, number];
export type GeoRing = GeoPosition[];

export type DeliveryArea =
  | { type: "Polygon"; coordinates: GeoRing[] }
  | { type: "MultiPolygon"; coordinates: GeoRing[][] };

export type MapPoint = { latitude: number; longitude: number };

/** One shape to draw: its outer edge and any holes cut out of it. */
export type DeliveryShape = { outline: MapPoint[]; holes: MapPoint[][] };

function isPosition(value: unknown): value is GeoPosition {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number" &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  );
}

function isRing(value: unknown): value is GeoRing {
  return Array.isArray(value) && value.length >= 3 && value.every(isPosition);
}

function isPolygon(value: unknown): value is GeoRing[] {
  return Array.isArray(value) && value.length > 0 && value.every(isRing);
}

/** The server's GeoJSON, or null when it is missing or not a polygon. */
export function parseDeliveryArea(value: unknown): DeliveryArea | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const area = value as { type?: unknown; coordinates?: unknown };
  if (area.type === "Polygon" && isPolygon(area.coordinates)) {
    return { type: "Polygon", coordinates: area.coordinates };
  }
  if (
    area.type === "MultiPolygon" &&
    Array.isArray(area.coordinates) &&
    area.coordinates.length > 0 &&
    area.coordinates.every(isPolygon)
  ) {
    return { type: "MultiPolygon", coordinates: area.coordinates };
  }
  return null;
}

function polygonsOf(area: DeliveryArea): GeoRing[][] {
  return area.type === "Polygon" ? [area.coordinates] : area.coordinates;
}

function toPoints(ring: GeoRing): MapPoint[] {
  return ring.map(([longitude, latitude]) => ({ latitude, longitude }));
}

export function deliveryShapes(area: DeliveryArea): DeliveryShape[] {
  return polygonsOf(area).map(([outline, ...holes]) => ({
    outline: toPoints(outline),
    holes: holes.map(toPoints),
  }));
}

const EDGE_TOLERANCE = 1e-9;

function onSegment(point: MapPoint, a: GeoPosition, b: GeoPosition): boolean {
  const [ax, ay] = a;
  const [bx, by] = b;
  const { longitude: px, latitude: py } = point;
  const cross = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
  if (Math.abs(cross) > EDGE_TOLERANCE) {
    return false;
  }
  return (
    px >= Math.min(ax, bx) - EDGE_TOLERANCE &&
    px <= Math.max(ax, bx) + EDGE_TOLERANCE &&
    py >= Math.min(ay, by) - EDGE_TOLERANCE &&
    py <= Math.max(ay, by) + EDGE_TOLERANCE
  );
}

/** "inside" | "edge" | "outside" for one ring (ray casting). */
function ringPosition(point: MapPoint, ring: GeoRing): "inside" | "edge" | "outside" {
  const { longitude: x, latitude: y } = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    if (onSegment(point, ring[j], ring[i])) {
      return "edge";
    }
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside ? "inside" : "outside";
}

/**
 * True when the point is in the area. A point on an edge counts as inside;
 * a point in a hole counts as outside.
 */
export function isInsideDeliveryArea(area: DeliveryArea, point: MapPoint): boolean {
  return polygonsOf(area).some(([outline, ...holes]) => {
    if (ringPosition(point, outline) === "outside") {
      return false;
    }
    return holes.every((hole) => ringPosition(point, hole) !== "inside");
  });
}

/** Map region that shows the whole area, with some padding. */
export function deliveryAreaRegion(area: DeliveryArea) {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const [outline] of polygonsOf(area)) {
    for (const [longitude, latitude] of outline) {
      minLat = Math.min(minLat, latitude);
      maxLat = Math.max(maxLat, latitude);
      minLng = Math.min(minLng, longitude);
      maxLng = Math.max(maxLng, longitude);
    }
  }
  const padding = 1.3;
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * padding, 0.01),
    longitudeDelta: Math.max((maxLng - minLng) * padding, 0.01),
  };
}
