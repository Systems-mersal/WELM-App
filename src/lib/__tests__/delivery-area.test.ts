import {
  deliveryAreaRegion,
  deliveryShapes,
  isInsideDeliveryArea,
  parseDeliveryArea,
} from "../delivery-area";

// A 1°×1° square around (24.5, 46.5) with a hole in its middle.
const square = {
  type: "Polygon" as const,
  coordinates: [
    [
      [46, 24],
      [47, 24],
      [47, 25],
      [46, 25],
      [46, 24],
    ],
    [
      [46.4, 24.4],
      [46.6, 24.4],
      [46.6, 24.6],
      [46.4, 24.6],
      [46.4, 24.4],
    ],
  ] as [number, number][][],
};

describe("parseDeliveryArea", () => {
  it("accepts a Polygon and a MultiPolygon", () => {
    expect(parseDeliveryArea(square)).toEqual(square);
    const multi = { type: "MultiPolygon", coordinates: [square.coordinates] };
    expect(parseDeliveryArea(multi)).toEqual(multi);
  });

  it("rejects anything else", () => {
    expect(parseDeliveryArea(null)).toBeNull();
    expect(parseDeliveryArea({ type: "Point", coordinates: [46, 24] })).toBeNull();
    expect(parseDeliveryArea({ type: "Polygon", coordinates: [[[46, 24]]] })).toBeNull();
  });
});

describe("isInsideDeliveryArea", () => {
  it("accepts a point inside and on the edge", () => {
    expect(isInsideDeliveryArea(square, { latitude: 24.2, longitude: 46.2 })).toBe(true);
    expect(isInsideDeliveryArea(square, { latitude: 24, longitude: 46.5 })).toBe(true);
  });

  it("rejects a point outside or in a hole", () => {
    expect(isInsideDeliveryArea(square, { latitude: 25.5, longitude: 46.5 })).toBe(false);
    expect(isInsideDeliveryArea(square, { latitude: 24.5, longitude: 46.5 })).toBe(false);
  });

  it("checks every shape of a MultiPolygon", () => {
    const multi = parseDeliveryArea({
      type: "MultiPolygon",
      coordinates: [
        square.coordinates.slice(0, 1),
        [[[50, 20], [51, 20], [51, 21], [50, 20]]],
      ],
    })!;
    expect(isInsideDeliveryArea(multi, { latitude: 20.2, longitude: 50.5 })).toBe(true);
  });
});

describe("map helpers", () => {
  it("turns [lng, lat] into map points and frames the area", () => {
    const [shape] = deliveryShapes(square);
    expect(shape.outline[1]).toEqual({ latitude: 24, longitude: 47 });
    expect(shape.holes).toHaveLength(1);
    const region = deliveryAreaRegion(square);
    expect(region.latitude).toBeCloseTo(24.5);
    expect(region.longitude).toBeCloseTo(46.5);
    expect(region.latitudeDelta).toBeGreaterThan(1);
  });
});
