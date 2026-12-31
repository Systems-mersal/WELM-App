import React, { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Image, ScrollView, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppButton } from "../../components/buttons/AppButton";
import { AppIcon } from "../../components/icons/AppIcon";
import { AppText } from "../../components/typography/AppText";
import {
  computeInclusiveDays,
  createWelmBooking,
  useWelmBookingQuote,
  toEndOfDayIso,
  toStartOfDayIso,
  WELM_MAX_RENTAL_DAYS,
} from "../../features/bookings";
import { useWelmVehicle, vehicleLabel } from "../../features/vehicles";
import { trackEvent } from "../../lib/analytics";
import { apiErrorCode, apiErrorMessage } from "../../lib/api-error";
import type { RootStackParamList } from "../../navigation/types";
import { useBookingDraftStore } from "../../stores/booking-draft-store";
import { colors } from "../../theme/colors";
import { BookingStepHeader } from "../shared/BookingStepHeader";
import { StickyBottomBar, ToggleSwitch } from "../shared/BookingUi";

type Props = NativeStackScreenProps<RootStackParamList, "BookingReview">;

function parseDateOnly(value: string | null): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function BookingReviewScreen({ navigation, route }: Props) {
  const { t } = useTranslation(["booking-review", "booking-dates", "common"]);
  const insets = useSafeAreaInsets();
  const [submitting, setSubmitting] = useState(false);

  const draft = useBookingDraftStore();
  const setLastBookingId = useBookingDraftStore((s) => s.setLastBookingId);
  const resetDraft = useBookingDraftStore((s) => s.reset);
  const setWithoutDeposit = useBookingDraftStore((s) => s.setWithoutDeposit);

  const {
    data: vehicle,
    isPending: vehiclePending,
    refetch: refetchVehicle,
  } = useWelmVehicle(route.params.vehicleId);
  const vehicleName = vehicle ? vehicleLabel(vehicle).name : "";

  const start = parseDateOnly(draft.startDate);
  const end = parseDateOnly(draft.endDate);
  const startAt = start ? toStartOfDayIso(start, 10, 0) : null;
  const endAt = end ? toEndOfDayIso(end, 16, 0) : null;
  const extraCodes = useMemo(
    () => draft.extras.map((extra) => extra.code),
    [draft.extras],
  );

  // The server prices the booking. The draft numbers are only an estimate
  // shown until the quote arrives (or when an older server has no quote API).
  const { data: serverQuote, isFetching: quoteLoading } = useWelmBookingQuote(
    startAt && endAt
      ? {
          vehicleId: route.params.vehicleId,
          startAt,
          endAt,
          extras: extraCodes,
        }
      : null,
  );

  const days = serverQuote?.quotedDays ?? (draft.quotedDays || 1);
  const dailyRate =
    serverQuote?.quotedDailyRate ??
    (draft.quotedDailyRate || vehicle?.pricePerDay || 0);
  const extrasTotal =
    serverQuote?.quotedExtrasTotal ?? (draft.quotedExtrasTotal || 0);
  const rentalTotal = dailyRate * days;
  const tax = serverQuote?.quotedVat ?? draft.quotedVat;
  const grandTotal =
    serverQuote?.quotedTotal ??
    (draft.quotedTotal || rentalTotal + extrasTotal + tax);
  const isEstimate = !serverQuote;
  const extrasNames = draft.extras.map((extra) => extra.name).join(" · ");

  const dateLabel = useMemo(() => {
    if (!draft.startDate || !draft.endDate) return "—";
    return t("date-range", { start: draft.startDate, end: draft.endDate });
  }, [draft.endDate, draft.startDate, t]);

  const priceRows = useMemo(
    () => [
      {
        label: t("rental-line", { days, price: dailyRate }),
        amount: rentalTotal,
      },
      ...(extrasTotal > 0
        ? [
            {
              label: extrasNames
                ? t("extras-line-named", { names: extrasNames })
                : t("extras-line"),
              amount: extrasTotal,
            },
          ]
        : []),
      { label: t("tax-line"), amount: tax },
    ],
    [dailyRate, days, extrasNames, extrasTotal, rentalTotal, t, tax],
  );

  const handleSubmit = async () => {
    if (!start || !end) {
      Alert.alert(t("common:error"), t("submit-error"));
      return;
    }
    if (computeInclusiveDays(start, end) > WELM_MAX_RENTAL_DAYS) {
      Alert.alert(
        t("common:error"),
        t("booking-dates:max-days", { max: WELM_MAX_RENTAL_DAYS }),
      );
      return;
    }

    setSubmitting(true);
    try {
      const booking = await createWelmBooking({
        vehicleId: route.params.vehicleId,
        startAt: toStartOfDayIso(start, 10, 0),
        endAt: toEndOfDayIso(end, 16, 0),
        pickupLocation: draft.pickupLocation?.label ?? null,
        returnLocation: draft.returnLocation?.label ?? null,
        pickupBranchId: draft.pickupLocation?.branchId ?? null,
        returnBranchId: draft.returnLocation?.branchId ?? null,
        extras: draft.extras,
        withoutDeposit: draft.withoutDeposit,
        deliveryLocation: draft.deliveryLocation,
      });
      trackEvent("booking_request_submitted", {
        days: booking.quotedDays,
        extras: draft.extras.length,
        without_deposit: draft.withoutDeposit,
        delivery: Boolean(draft.deliveryLocation),
      });
      setLastBookingId(booking.id);
      const vehicleId = route.params.vehicleId;
      resetDraft();
      navigation.navigate("BookingConfirmed", {
        vehicleId,
        bookingId: booking.id,
      });
    } catch (error) {
      const message = apiErrorMessage(error) ?? "";
      const code = apiErrorCode(error);
      if (code === "delivery_outside_area" || code === "delivery_not_available") {
        // The branch changed its area since the point was picked.
        Alert.alert(
          t("common:error"),
          t(
            code === "delivery_outside_area"
              ? "delivery-outside"
              : "delivery-unavailable",
          ),
        );
      } else if (code === "max_days_exceeded") {
        Alert.alert(
          t("common:error"),
          t("booking-dates:max-days", { max: WELM_MAX_RENTAL_DAYS }),
        );
      } else if (message.toLowerCase().includes("profile")) {
        Alert.alert(t("common:error"), t("profile-required"), [
          {
            text: "OK",
            onPress: () => navigation.navigate("ProfileGate"),
          },
        ]);
      } else {
        Alert.alert(t("common:error"), t("submit-error"));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!vehicle) {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-backgroundWarm px-6">
        {vehiclePending ? (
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
    );
  }

  return (
    <View className="flex-1 bg-backgroundWarm">
      <BookingStepHeader
        step={t("step", { current: 3, total: 4 })}
        title={t("title")}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: insets.bottom + 120,
          paddingHorizontal: 20,
        }}
      >
        <View className="mt-4 flex-row rounded-[20px] bg-white p-4">
          <View className="me-3 flex-1 items-start justify-center">
            <AppText variant="label" className="text-start">
              {vehicleName}
              {vehicle.year ? ` ${vehicle.year}` : ""}
            </AppText>
            <View className="mt-1 flex-row items-center gap-1">
              <AppIcon name="calendar" size={14} color={colors.textMuted} />
              <AppText variant="caption" muted>
                {dateLabel}
              </AppText>
            </View>
            <View className="mt-1 flex-row items-center gap-1">
              <AppIcon name="map-pin" size={12} color={colors.textMuted} />
              <AppText variant="caption" muted>
                {draft.pickupLocation?.label || t("location-value")}
              </AppText>
            </View>
            {draft.deliveryLocation ? (
              <View className="mt-1 flex-row items-center gap-1">
                <AppIcon name="map-pin" size={12} color={colors.primary} />
                <AppText variant="caption" muted numberOfLines={2} className="flex-1 text-start">
                  {t("deliver-to", {
                    location: draft.deliveryLocation.address || t("delivery-pinned"),
                  })}
                </AppText>
              </View>
            ) : null}
            {draft.returnLocation ? (
              <View className="mt-1 flex-row items-center gap-1">
                <AppIcon name="map-pin" size={12} color={colors.textMuted} />
                <AppText variant="caption" muted>
                  {t("return-to", { location: draft.returnLocation.label })}
                </AppText>
              </View>
            ) : null}
          </View>
          <View className="h-[70px] w-[100px] items-center justify-center overflow-hidden rounded-2xl bg-background">
            <Image
              source={vehicle.imageSource}
              style={{ width: 100, height: 70 }}
              resizeMode={vehicle.hasPhoto ? "cover" : "contain"}
            />
          </View>
        </View>

        <View className="mt-4 rounded-[20px] bg-white px-[18px] py-[18px]">
          <AppText variant="subtitle" className="mb-4 text-start">
            {t("price-breakdown")}
          </AppText>
          <View className="mb-4 h-px bg-border" />
          {priceRows.map((row) => (
            <View
              key={row.label}
              className="mb-4 flex-row items-center justify-between gap-3"
            >
              <AppText variant="body" muted className="flex-1 text-start">
                {row.label}
              </AppText>
              <AppText variant="label">
                {row.amount} {t("common:currency")}
              </AppText>
            </View>
          ))}
          <View className="mb-4 h-px bg-border" />
          <View className="flex-row items-center justify-between gap-3">
            <AppText variant="subtitle">{t("total")}</AppText>
            <AppText variant="title" className="text-primary">
              {grandTotal} {t("common:currency")}
            </AppText>
          </View>
          {quoteLoading ? (
            <View className="mt-3 flex-row items-center gap-2">
              <ActivityIndicator size="small" color={colors.primary} />
              <AppText variant="caption" muted>
                {t("quote-loading")}
              </AppText>
            </View>
          ) : isEstimate ? (
            <AppText variant="caption" muted className="mt-3 text-start">
              {t("quote-estimate")}
            </AppText>
          ) : null}
        </View>

        <View className="mt-4 flex-row items-center rounded-[20px] bg-white px-[18px] py-[18px]">
          <View className="me-4 flex-1 items-start">
            <AppText variant="label" className="text-start">
              {t("no-deposit-title")}
            </AppText>
            <AppText variant="caption" muted className="mt-1 text-start">
              {t(draft.withoutDeposit ? "no-deposit-on" : "no-deposit-off")}
            </AppText>
          </View>
          <ToggleSwitch
            value={draft.withoutDeposit}
            onValueChange={setWithoutDeposit}
            accessibilityLabel={t("no-deposit-title")}
          />
        </View>

        <View className="mt-4 rounded-[20px] border border-border bg-primaryMuted/40 px-4 py-3">
          <AppText variant="caption" className="text-start text-primaryDeep">
            {t("no-payment-note")}
          </AppText>
        </View>
      </ScrollView>

      <StickyBottomBar>
        {submitting ? (
          <View className="items-center py-2">
            <ActivityIndicator color={colors.primary} />
            <AppText variant="caption" muted className="mt-2">
              {t("submitting")}
            </AppText>
          </View>
        ) : (
          <AppButton
            label={t("submit-request")}
            disabled={quoteLoading}
            onPress={() => {
              void handleSubmit();
            }}
            className="h-[58px] rounded-[29px]"
          />
        )}
      </StickyBottomBar>
    </View>
  );
}
