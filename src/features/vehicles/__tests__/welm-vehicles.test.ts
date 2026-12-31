import { AxiosError, AxiosHeaders } from "axios";

import { apiClient } from "../../../lib/api-client";
import type { Vehicle } from "../../../types";
import {
  fetchWelmDeliveryArea,
  fetchWelmVehicles,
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

describe("branch radius", () => {
  it("keeps the radius each branch serves", () => {
    expect(
      mapWelmVehicleDto({ ...dto, branch: { ...dto.branch, radiusKm: 15 } })
        .branchRadiusKm,
    ).toBe(15);
    expect(mapWelmVehicleDto(dto).branchRadiusKm).toBeUndefined();
  });

  it("sends only the customer's point; the server applies the radius", async () => {
    const get = apiClient.get as jest.Mock;
    get.mockResolvedValue({ data: { vehicles: [], pagination: {} } });
    await fetchWelmVehicles({ latitude: 24.7, longitude: 46.7 });
    const params = get.mock.calls[0][1].params;
    expect(params).toMatchObject({ latitude: 24.7, longitude: 46.7 });
    expect(params).not.toHaveProperty("radiusKm");
  });
});

describe("fetchWelmDeliveryArea", () => {
  const get = apiClient.get as jest.Mock;
  beforeEach(() => get.mockReset());

  it("returns the branch's polygon", async () => {
    const area = {
      type: "Polygon",
      coordinates: [[[46, 24], [47, 24], [47, 25], [46, 24]]],
    };
    get.mockResolvedValue({ data: { branchId: "b1", deliveryArea: area } });
    await expect(fetchWelmDeliveryArea("v1")).resolves.toEqual(area);
    expect(get).toHaveBeenCalledWith("/api/welm/vehicles/v1/delivery-area");
  });

  it("is null when the branch does not deliver", async () => {
    get.mockResolvedValue({ data: { branchId: "b1", deliveryArea: null } });
    await expect(fetchWelmDeliveryArea("v1")).resolves.toBeNull();
  });

  it("is null while the server does not serve the route", async () => {
    get.mockRejectedValue(
      new AxiosError("Not found", "404", undefined, undefined, {
        status: 404,
        statusText: "Not Found",
        data: {},
        headers: {},
        config: { headers: new AxiosHeaders() },
      }),
    );
    await expect(fetchWelmDeliveryArea("v1")).resolves.toBeNull();
  });
});
