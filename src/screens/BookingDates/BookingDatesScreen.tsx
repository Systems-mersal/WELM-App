import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppButton } from "../../components/buttons/AppButton";
import { AppIcon } from "../../components/icons/AppIcon";
import { AppText } from "../../components/typography/AppText";
import {
  computeInclusiveDays,
  computeLocalQuote,
  WELM_MAX_RENTAL_DAYS,
} from "../../features/bookings";
import { SelectSheet } from "../../components/sheets/SelectSheet";
import {
  useWelmDeliveryArea,
  useWelmVehicle,
  useWelmVehicleBranches,
} from "../../features/vehicles";
import { useRtl } from "../../hooks/useRtl";
import type { RootStackParamList } from "../../navigation/types";
import { useBookingDraftStore } from "../../stores/booking-draft-store";
import { colors } from "../../theme/colors";
import { BookingStepHeader } from "../shared/BookingStepHeader";
import { StickyBottomBar, ToggleSwitch } from "../shared/BookingUi";

type Props = NativeStackScreenProps<RootStackParamList, "BookingDates">;

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isBeforeDay(a: Date, b: Date): boolean {
  return startOfDay(a).getTime() < startOfDay(b).getTime();
}

function isInRange(day: Date, start: Date | null, end: Date | null): boolean {
  if (!start || !end) return false;
  const t = startOfDay(day).getTime();
  return t > startOfDay(start).getTime() && t < startOfDay(end).getTime();
}

export function BookingDatesScreen({ navigation, route }: Props) {
  const { t } = useTranslation(["booking-dates", "common"]);
  const insets = useSafeAreaInsets();
  const { chevronStart, chevronEnd } = useRtl();
  const today = useMemo(() => startOfDay(new Date()), []);
  const [cursor, setCursor] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [rangeStart, setRangeStart] = useState<Date | null>(today);
  const [rangeEnd, setRangeEnd] = useState<Date | null>(null);
  const [rangeError, setRangeError] = useState<"max-days" | null>(null);
  const [differentReturn, setDifferentReturn] = useState(false);
  const [returnBranchId, setReturnBranchId] = useState<string | null>(null);
  const [branchSheetOpen, setBranchSheetOpen] = useState(false);

  const {
    data: vehicle,
    isPending: vehiclePending,
    isError: vehicleError,
    refetch: refetchVehicle,
  } = useWelmVehicle(route.params.vehicleId);
  const { data: branches } = useWelmVehicleBranches(route.params.vehicleId);
  // Delivery is offered only when the car's branch drew a delivery area.
  const { data: deliveryArea } = useWelmDeliveryArea(route.params.vehicleId);
  const canDeliver = Boolean(deliveryArea);
  const [wantsDelivery, setWantsDelivery] = useState(false);
  const deliveryLocation = useBookingDraftStore(
    (state) => state.deliveryLocation,
  );
  const setDeliveryLocation = useBookingDraftStore(
    (state) => state.setDeliveryLocation,
  );

  // A new booking starts without a delivery point from an earlier car.
  useEffect(() => {
    setDeliveryLocation(null);
  }, [route.params.vehicleId, setDeliveryLocation]);
  const dailyRate = vehicle?.pricePerDay ?? 0;

  // Return choices are the company's other branches. With none on offer the
  // car simply goes back to where it was picked up.
  const returnBranches = useMemo(
    () => (branches ?? []).filter((branch) => branch.id !== vehicle?.branchId),
    [branches, vehicle?.branchId],
  );
  const returnBranch =
    returnBranches.find((branch) => branch.id === returnBranchId) ?? null;
  const pickupLabel = vehicle?.locationLabel ?? "";

  const setDates = useBookingDraftStore((state) => state.setDates);
  const setQuote = useBookingDraftStore((state) => state.setQuote);
  const setLocations = useBookingDraftStore((state) => state.setLocations);
  const setVehicleId = useBookingDraftStore((state) => state.setVehicleId);

  const weekdayLabels = useMemo(
    () => Array.from({ length: 7 }, (_, i) => t(`weekdays.${i}`)),
    [t],
  );

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const calendarCells = useMemo(() => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDay = new Date(year, month, 1).getDay();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);
    return cells;
  }, [month, year]);

  const selectedDays =
    rangeStart && rangeEnd ? computeInclusiveDays(rangeStart, rangeEnd) : 0;
  const quote = computeLocalQuote(dailyRate, Math.max(selectedDays, 1));
  const totalPrice = rangeStart && rangeEnd ? quote.quotedTotal : 0;

  const shiftMonth = (delta: number) => {
    setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const onSelectDay = (day: number) => {
    const selected = startOfDay(new Date(year, month, day));
    if (isBeforeDay(selected, today)) return;

    if (!rangeStart || (rangeStart && rangeEnd)) {
      setRangeStart(selected);
      setRangeEnd(null);
      setRangeError(null);
      return;
    }

    if (isBeforeDay(selected, rangeStart)) {
      setRangeStart(selected);
      setRangeEnd(null);
      setRangeError(null);
      return;
    }

    if (computeInclusiveDays(rangeStart, selected) > WELM_MAX_RENTAL_DAYS) {
      setRangeError("max-days");
      return;
    }

    setRangeError(null);
    setRangeEnd(selected);
  };

  const getDayStyle = (day: number) => {
    const date = startOfDay(new Date(year, month, day));
    if (isBeforeDay(date, today)) return "bg-transparent opacity-40";
    if (rangeStart && sameDay(date, rangeStart)) return "bg-primary";
    if (rangeEnd && sameDay(date, rangeEnd)) return "bg-primary";
    if (isInRange(date, rangeStart, rangeEnd)) return "bg-primaryMuted";
    return "bg-transparent";
  };

  const getDayTextStyle = (day: number) => {
    const date = startOfDay(new Date(year, month, day));
    if (isBeforeDay(date, today)) return "text-textMuted";
    if (
      (rangeStart && sameDay(date, rangeStart)) ||
      (rangeEnd && sameDay(date, rangeEnd))
    ) {
      return "text-white";
    }
    return "text-text";
  };

  const canContinue = Boolean(
    vehicle &&
      (!differentReturn || returnBranch) &&
      (!wantsDelivery || deliveryLocation) &&
      rangeStart &&
      rangeEnd &&
      selectedDays >= 1 &&
      selectedDays <= WELM_MAX_RENTAL_DAYS &&
      dailyRate >= 0,
  );

  const handleContinue = () => {
    if (!rangeStart || !rangeEnd || !vehicle) return;
    const pad = (n: number) => n.toString().padStart(2, "0");
    const startStr = `${rangeStart.getFullYear()}-${pad(rangeStart.getMonth() + 1)}-${pad(rangeStart.getDate())}`;
    const endStr = `${rangeEnd.getFullYear()}-${pad(rangeEnd.getMonth() + 1)}-${pad(rangeEnd.getDate())}`;
    const days = computeInclusiveDays(rangeStart, rangeEnd);
    const nextQuote = computeLocalQuote(dailyRate, days);

    setVehicleId(route.params.vehicleId);
    setDates(startStr, endStr);
    setQuote(nextQuote);
    setLocations(
      pickupLabel
        ? { branchId: vehicle.branchId ?? null, label: pickupLabel }
        : null,
      differentReturn && returnBranch
        ? { branchId: returnBranch.id, label: returnBranch.name }
        : null,
    );
    if (!wantsDelivery) {
      setDeliveryLocation(null);
    }
    navigation.navigate("BookingExtras", { vehicleId: route.params.vehicleId });
  };

  if (!vehicle) {
    return (
      <View className="flex-1 bg-backgroundWarm">
        <BookingStepHeader
          step={t("step", { current: 1, total: 4 })}
          title={t("title")}
          onBack={() => navigation.goBack()}
        />
        <View className="flex-1 items-center justify-center gap-3 px-6">
          {vehiclePending && !vehicleError ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <>
              <AppText className="text-center">{t("common:error")}</AppText>
              <AppButton
                label={t("common:retry")}
                onPress={() => {
                  void refetchVehicle();
                }}
              />
            </>
          )}
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-backgroundWarm">
      <BookingStepHeader
        step={t("step", { current: 1, total: 4 })}
        title={t("title")}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: insets.bottom + 120,
          paddingHorizontal: 24,
        }}
      >
        <View className="mt-3 rounded-[20px] bg-white px-[18px] py-[18px]">
          <View className="flex-row items-start justify-between">
            <View className="me-3 flex-1 items-start">
              <AppText variant="caption" muted>
                {t("pickup-location")}
              </AppText>
              <AppText variant="label" className="mt-1 text-start">
                {pickupLabel || t("pickup-location-unknown")}
              </AppText>
            </View>
            <View className="h-11 w-11 items-center justify-center rounded-full bg-primary/10">
              <AppIcon name="map-pin" size={20} color={colors.primary} />
            </View>
          </View>

          {canDeliver ? (
            <>
              <View className="my-4 h-px bg-border" />

              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-1 items-start">
                  <AppText variant="body" className="text-start">
                    {t("delivery-toggle")}
                  </AppText>
                  <AppText variant="caption" muted className="mt-0.5 text-start">
                    {t("delivery-toggle-hint")}
                  </AppText>
                </View>
                <ToggleSwitch
                  value={wantsDelivery}
                  accessibilityLabel={t("delivery-toggle")}
                  onValueChange={(next) => {
                    setWantsDelivery(next);
                    if (next && !deliveryLocation) {
                      navigation.navigate("BookingDelivery", {
                        vehicleId: route.params.vehicleId,
                      });
                    }
                  }}
                />
              </View>

              {wantsDelivery ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("delivery-location")}
                  onPress={() =>
                    navigation.navigate("BookingDelivery", {
                      vehicleId: route.params.vehicleId,
                    })
                  }
                  className="mt-4 flex-row items-center justify-between gap-3 rounded-2xl border border-border px-4 py-3 active:opacity-70"
                >
                  <View className="flex-1 items-start">
                    <AppText variant="caption" muted>
                      {t("delivery-location")}
                    </AppText>
                    <AppText
                      variant="label"
                      numberOfLines={2}
                      className={`mt-1 text-start ${deliveryLocation ? "" : "text-textMuted"}`}
                    >
                      {deliveryLocation
                        ? deliveryLocation.address || t("delivery-pinned")
                        : t("choose-delivery-location")}
                    </AppText>
                  </View>
                  <AppIcon name={chevronEnd} size={16} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </>
          ) : null}

          {returnBranches.length > 0 ? (
            <>
              <View className="my-4 h-px bg-border" />

              <View className="flex-row items-center justify-between gap-3">
                <AppText variant="body" className="flex-1 text-start">
                  {t("different-return-location")}
                </AppText>
                <ToggleSwitch
                  value={differentReturn}
                  onValueChange={(next) => {
                    setDifferentReturn(next);
                    if (next && !returnBranch) {
                      setBranchSheetOpen(true);
                    }
                  }}
                />
              </View>

              {differentReturn ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("return-location")}
                  onPress={() => setBranchSheetOpen(true)}
                  className="mt-4 flex-row items-center justify-between gap-3 rounded-2xl border border-border px-4 py-3 active:opacity-70"
                >
                  <View className="flex-1 items-start">
                    <AppText variant="caption" muted>
                      {t("return-location")}
                    </AppText>
                    <AppText
                      variant="label"
                      className={`mt-1 text-start ${returnBranch ? "" : "text-textMuted"}`}
                    >
                      {returnBranch
                        ? [returnBranch.name, returnBranch.city]
                            .filter(Boolean)
                            .join(" · ")
                        : t("choose-return-location")}
                    </AppText>
                  </View>
                  <AppIcon name={chevronEnd} size={16} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </>
          ) : null}
        </View>

        <View className="mt-4 rounded-[20px] bg-white px-[18px] py-[18px]">
          <View className="flex-row items-center justify-between">
            <Pressable
              accessibilityRole="button"
              onPress={() => shiftMonth(-1)}
              className="h-8 w-8 items-center justify-center rounded-full bg-background active:opacity-70"
            >
              <AppIcon name={chevronStart} size={16} color={colors.text} />
            </Pressable>
            <AppText variant="subtitle">
              {t(`months.${month}`)} {year}
            </AppText>
            <Pressable
              accessibilityRole="button"
              onPress={() => shiftMonth(1)}
              className="h-8 w-8 items-center justify-center rounded-full bg-background active:opacity-70"
            >
              <AppIcon name={chevronEnd} size={16} color={colors.text} />
            </Pressable>
          </View>

          <View className="mt-4 flex-row">
            {weekdayLabels.map((label) => (
              <View key={label} className="flex-1 items-center py-1">
                <AppText variant="caption" muted>
                  {label}
                </AppText>
              </View>
            ))}
          </View>

          <View className="mt-2 flex-row flex-wrap">
            {calendarCells.map((day, index) => (
              <View key={`cell-${index}`} className="w-[14.28%] items-center py-1">
                {day ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={isBeforeDay(new Date(year, month, day), today)}
                    onPress={() => onSelectDay(day)}
                    className={`h-10 w-10 items-center justify-center rounded-full ${getDayStyle(day)}`}
                  >
                    <AppText variant="body" className={getDayTextStyle(day)}>
                      {day}
                    </AppText>
                  </Pressable>
                ) : (
                  <View className="h-10 w-10" />
                )}
              </View>
            ))}
          </View>
          <AppText variant="caption" muted className="mt-3 text-center">
            {t("select-range-hint")}
          </AppText>
          {rangeError === "max-days" ? (
            <AppText variant="caption" className="mt-2 text-center text-danger">
              {t("max-days", { max: WELM_MAX_RENTAL_DAYS })}
            </AppText>
          ) : null}
        </View>

        <View className="mt-4 flex-row gap-3">
          <View className="flex-1 rounded-[20px] bg-white px-4 py-3.5">
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-1 items-start">
                <AppText variant="caption" muted>
                  {t("pickup-time")}
                </AppText>
                <AppText variant="label" className="mt-0.5">
                  {t("pickup-time-value")}
                </AppText>
              </View>
              <View className="h-9 w-9 items-center justify-center rounded-full bg-primary/10">
                <AppIcon name="clock" size={18} color={colors.primary} />
              </View>
            </View>
          </View>
          <View className="flex-1 rounded-[20px] bg-white px-4 py-3.5">
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-1 items-start">
                <AppText variant="caption" muted>
                  {t("return-time")}
                </AppText>
                <AppText variant="label" className="mt-0.5">
                  {t("return-time-value")}
                </AppText>
              </View>
              <View className="h-9 w-9 items-center justify-center rounded-full bg-primary/10">
                <AppIcon name="clock" size={18} color={colors.primary} />
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      <SelectSheet
        visible={branchSheetOpen}
        title={t("return-location")}
        options={returnBranches.map((branch) => ({
          value: branch.id,
          label: [branch.name, branch.city].filter(Boolean).join(" · "),
        }))}
        selected={returnBranchId ?? undefined}
        onSelect={setReturnBranchId}
        onClose={() => setBranchSheetOpen(false)}
        closeLabel={t("common:cancel")}
      />

      <StickyBottomBar>
        <View className="flex-row items-center justify-between">
          <View className="items-start">
            <AppText variant="subtitle" className="text-primary">
              {totalPrice} {t("common:currency")}
            </AppText>
            <AppText variant="caption" muted>
              {rangeStart && rangeEnd
                ? t("days", { count: selectedDays })
                : t("select-dates")}
            </AppText>
          </View>
          <AppButton
            label={t("continue")}
            disabled={!canContinue}
            onPress={handleContinue}
            className="h-[58px] min-w-[126px] rounded-[29px]"
          />
        </View>
      </StickyBottomBar>
    </View>
  );
}
