import type { Vehicle } from "../../../types";
import {
  filterVehiclesByQuery,
  mapWelmVehicleDto,
  type WelmVehicleDto,
} from "../api/welm-vehicles";

jest.mock("../../../lib/api-client", () => ({
  apiClient: { get: jest.fn() },
}));

const dto: WelmVehicleDto = {
  id: "v1",
  displayNumber: null,
  make: "Toyota",
  model: "Camry",
  year: 2025,
  color: null,
  carClass: "Sedan",
  photos: ["https://example.com/a.jpg", " "],
  dailyRate: 180,
  monthlyRate: null,
  branch: {
    id: "b1",
    name: "Olaya Branch",
    city: "Riyadh",
    latitude: 24.7,
    longitude: 46.7,
  },
  status: "Available",
};

describe("mapWelmVehicleDto", () => {
  it("maps the Tajeer car, its branch and its photos", () => {
    const vehicle = mapWelmVehicleDto(dto);
    expect(vehicle).toMatchObject({
      id: "v1",
      displayName: "Toyota Camry",
      pricePerDay: 180,
      category: "sedan",
      hasPhoto: true,
      branchId: "b1",
      locationLabel: "Olaya Branch",
      latitude: 24.7,
      longitude: 46.7,
    });
    expect(vehicle.gallery).toEqual([{ uri: "https://example.com/a.jpg" }]);
  });

  it("flags a car without photos so the UI shows the placeholder", () => {
    expect(mapWelmVehicleDto({ ...dto, photos: [] }).hasPhoto).toBe(false);
  });
});

describe("filterVehiclesByQuery", () => {
  const vehicles: Vehicle[] = [
    mapWelmVehicleDto(dto),
    mapWelmVehicleDto({
      ...dto,
      id: "v2",
      make: "Hyundai",
      model: "Tucson",
      year: 2024,
      branch: { ...dto.branch, name: "Airport Branch" },
    }),
  ];

  it("returns everything for an empty query", () => {
    expect(filterVehiclesByQuery(vehicles, "  ")).toHaveLength(2);
  });

  it("matches make, model, year and branch, ignoring case", () => {
    expect(filterVehiclesByQuery(vehicles, "camry").map((v) => v.id)).toEqual(["v1"]);
    expect(filterVehiclesByQuery(vehicles, "HYUNDAI 2024").map((v) => v.id)).toEqual(["v2"]);
    expect(filterVehiclesByQuery(vehicles, "airport").map((v) => v.id)).toEqual(["v2"]);
  });

  it("requires every word to match", () => {
    expect(filterVehiclesByQuery(vehicles, "toyota tucson")).toEqual([]);
  });
});
