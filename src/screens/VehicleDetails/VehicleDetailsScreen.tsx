import React, { useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppButton } from "../../components/buttons/AppButton";
import { AppIcon } from "../../components/icons/AppIcon";
import { BranchMap } from "../../components/maps/BranchMap";
import { VehicleGallery } from "../../components/media/VehicleGallery";
import { AppText } from "../../components/typography/AppText";
import { useWelmVehicle, vehicleLabel } from "../../features/vehicles";
import { useRtl } from "../../hooks/useRtl";
import type { RootStackParamList } from "../../navigation/types";
import { useBookingDraftStore } from "../../stores/booking-draft-store";
import { useFavoritesStore } from "../../stores/favorites-store";
import { colors } from "../../theme/colors";
import { StickyBottomBar } from "../shared/BookingUi";

type Props = NativeStackScreenProps<RootStackParamList, "VehicleDetails">;

const FEATURE_KEYS = ["wifi", "sound", "ac"] as const;

export function VehicleDetailsScreen({ navigation, route }: Props) {
  const { t } = useTranslation(["vehicle-details", "common"]);
  const insets = useSafeAreaInsets();
  const { chevronStart } = useRtl();
  const vehicleId = route.params.vehicleId;
  const isFavorite = useFavoritesStore((state) =>
    state.vehicleIds.includes(vehicleId),
  );
  const toggleFavorite = useFavoritesStore((state) => state.toggle);
  const {
    data: vehicle,
    isLoading,
    isError,
    refetch,
  } = useWelmVehicle(vehicleId);

  const name = vehicle ? vehicleLabel(vehicle).name : "";

  const galleryImages = useMemo(() => {
    if (!vehicle) return [];
    if (vehicle.gallery?.length) return vehicle.gallery;
    return [vehicle.imageSource];
  }, [vehicle]);

  const setVehicleId = useBookingDraftStore((state) => state.setVehicleId);

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!vehicle || isError) {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-background px-6">
        <AppText className="text-center">{t("common:error")}</AppText>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void refetch();
          }}
          className="rounded-pill bg-primary px-5 py-2 active:opacity-80"
        >
          <AppText variant="caption" className="text-white">
            {t("common:retry")}
          </AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          className="rounded-pill border border-border px-5 py-2 active:opacity-80"
        >
          <AppText variant="caption">{t("common:back")}</AppText>
        </Pressable>
      </View>
    );
  }

  const transmissionLabel =
    vehicle.transmission === "automatic"
      ? t("vehicle-details:automatic")
      : t("vehicle-details:manual");

  const fuelLabel =
    vehicle.fuelType === "electric"
      ? t("vehicle-details:electric")
      : t("vehicle-details:petrol");

  const handleBook = () => {
    setVehicleId(vehicle.id);
    navigation.navigate("BookingDates", { vehicleId: vehicle.id });
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
      >
        <View className="relative h-[300px] w-full">
          <VehicleGallery images={galleryImages} height={300} />
          <View
            className="absolute inset-x-0 top-0 flex-row items-center justify-between px-6"
            style={{ paddingTop: insets.top + 8 }}
            pointerEvents="box-none"
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(
                isFavorite ? "common:a11y.unfavorite" : "common:a11y.favorite",
              )}
              accessibilityState={{ selected: isFavorite }}
              onPress={() => toggleFavorite(vehicleId)}
              className="h-[38px] w-[38px] items-center justify-center rounded-full bg-white/90 active:opacity-70"
            >
              <AppIcon
                name={isFavorite ? "heart-filled" : "heart"}
                size={18}
                color={isFavorite ? colors.danger : colors.text}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common:back")}
              onPress={() => navigation.goBack()}
              className="h-[38px] w-[38px] items-center justify-center rounded-full bg-white/90 active:opacity-70"
            >
              <AppIcon name={chevronStart} size={18} color={colors.text} />
            </Pressable>
          </View>
        </View>

        <View className="-mt-6 rounded-tl-[24px] rounded-tr-[24px] bg-white px-6 pt-6">
          <AppText variant="title" className="text-start">
            {name}
            {vehicle.year ? ` ${vehicle.year}` : ""}
          </AppText>

          {vehicle.locationLabel ? (
            <AppText variant="caption" muted className="mt-1 text-start">
              {vehicle.locationLabel}
            </AppText>
          ) : null}

          <View className="mt-2 flex-row flex-wrap items-center justify-start gap-2">
            <AppText variant="caption" muted>
              {t(`vehicle-details:categories.${vehicle.category}`)}
            </AppText>
            {vehicle.rating > 0 ? (
              <>
                <AppText variant="caption" muted>
                  •
                </AppText>
                <AppIcon name="star" size={14} color={colors.primary} />
                <AppText variant="caption" className="text-text">
                  {vehicle.rating}
                </AppText>
                <AppText variant="caption" muted>
                  {t("vehicle-details:review-count", { count: 128 })}
                </AppText>
              </>
            ) : null}
          </View>

          <View className="mt-6 flex-row justify-between gap-2">
            {[
              { value: transmissionLabel, label: t("vehicle-details:transmission") },
              { value: fuelLabel, label: t("vehicle-details:fuel-type") },
              {
                value: t("vehicle-details:seats-count", { count: vehicle.seats }),
                label: t("vehicle-details:capacity"),
              },
              {
                value: String(vehicle.year ?? "—"),
                label: t("vehicle-details:model-year"),
              },
            ].map((spec) => (
              <View
                key={spec.label}
                className="flex-1 items-center rounded-2xl bg-background px-1 py-3"
              >
                <AppText variant="label" className="text-center text-sm">
                  {spec.value}
                </AppText>
                <AppText variant="caption" muted className="mt-1 text-center text-xs">
                  {spec.label}
                </AppText>
              </View>
            ))}
          </View>

          <AppText variant="subtitle" className="mt-6 text-start">
            {t("vehicle-details:features")}
          </AppText>
          <View className="mt-3 flex-row flex-wrap justify-start gap-2">
            {FEATURE_KEYS.map((key) => (
              <View key={key} className="rounded-full border border-border px-3 py-2">
                <AppText variant="caption">{t(`vehicle-details:feature-items.${key}`)}</AppText>
              </View>
            ))}
          </View>

          <AppText variant="subtitle" className="mt-6 text-start">
            {t("vehicle-details:terms-title")}
          </AppText>
          <View className="mt-3 rounded-[20px] bg-backgroundWarm px-4 py-4">
            <View className="mb-3 flex-row items-center justify-start gap-2">
              <AppIcon name="shield" size={16} color={colors.primary} />
              <AppText variant="body" className="flex-1 text-start">
                {t("vehicle-details:insurance-included")}
              </AppText>
            </View>
            <View className="flex-row items-center justify-start gap-2">
              <AppIcon name="compass" size={16} color={colors.primary} />
              <AppText variant="body" className="flex-1 text-start">
                {t("vehicle-details:mileage-included")}
              </AppText>
            </View>
          </View>

          <AppText variant="subtitle" className="mt-6 text-start">
            {t("vehicle-details:pickup-location")}
          </AppText>
          <View className="mt-3">
            {vehicle.latitude != null && vehicle.longitude != null ? (
              <BranchMap
                latitude={vehicle.latitude}
                longitude={vehicle.longitude}
                label={vehicle.locationLabel}
                openLabel={t("vehicle-details:open-in-maps")}
              />
            ) : (
              <View className="flex-row items-center gap-2 rounded-xl border border-border bg-white px-4 py-4">
                <AppIcon name="map-pin" size={16} color={colors.primary} />
                <AppText variant="body" className="flex-1 text-start">
                  {vehicle.locationLabel ??
                    t("vehicle-details:pickup-location-unknown")}
                </AppText>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      <StickyBottomBar>
        <View className="flex-row items-center justify-between">
          <View className="items-start">
            <View className="flex-row items-baseline gap-1">
              <AppText variant="subtitle" className="text-primary">
                {vehicle.pricePerDay} {t("common:currency")}
              </AppText>
              <AppText variant="caption" muted>
                {t("vehicle-details:per-day")}
              </AppText>
            </View>
            <AppText variant="caption" muted className="mt-0.5">
              {t("vehicle-details:vat-included")}
            </AppText>
          </View>
          <AppButton
            label={t("vehicle-details:book-now")}
            onPress={handleBook}
            className="h-14 min-w-[180px] rounded-[28px]"
          />
        </View>
      </StickyBottomBar>
    </View>
  );
}
