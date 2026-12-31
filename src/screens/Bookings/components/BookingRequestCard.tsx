import React, { memo, useCallback, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";

import { AppText } from "../../../components/typography/AppText";
import { apiErrorMessage, isEndpointMissing } from "../../../lib/api-error";
import {
  bookingNeedsPayment,
  bookingVehicleName,
  cancelWelmBooking,
  canCancelBooking,
  confirmWelmBookingPayment,
  skipWelmBookingPayment,
  quotedTotalToCents,
  WELM_BOOKINGS_QUERY_KEY,
  type WelmBookingDto,
} from "../../../features/bookings";
import { ApplePayButton } from "../../../payments/ApplePayButton";
import { PaymentService } from "../../../payments/PaymentService";
import { BookingStatusTimeline } from "./BookingStatusTimeline";

export const BookingRequestCard = memo(function BookingRequestCard({
  booking,
  onPress,
}: {
  booking: WelmBookingDto;
  onPress?: (bookingId: string) => void;
}) {
  const { t } = useTranslation(["bookings", "common"]);
  const queryClient = useQueryClient();
  const [paying, setPaying] = useState(false);
  const needsPay = bookingNeedsPayment(booking);

  const [cancelling, setCancelling] = useState(false);
  const canCancel = canCancelBooking(booking);

  const vehicleName = bookingVehicleName(booking);

  const performCancel = useCallback(async () => {
    setCancelling(true);
    try {
      await cancelWelmBooking(booking.id);
      await queryClient.invalidateQueries({ queryKey: WELM_BOOKINGS_QUERY_KEY });
      Alert.alert(t("cancel-success-title"), t("cancel-success-message"));
    } catch (error) {
      Alert.alert(
        t("cancel-error-title"),
        isEndpointMissing(error)
          ? t("cancel-unavailable")
          : (apiErrorMessage(error) ?? t("cancel-error-message")),
      );
    } finally {
      setCancelling(false);
    }
  }, [booking.id, queryClient, t]);

  const onCancel = useCallback(() => {
    if (cancelling) return;
    Alert.alert(t("cancel-confirm-title"), t("cancel-confirm-message"), [
      { text: t("cancel-keep"), style: "cancel" },
      {
        text: t("cancel-confirm"),
        style: "destructive",
        onPress: () => {
          void performCancel();
        },
      },
    ]);
  }, [cancelling, performCancel, t]);

  const onPay = useCallback(async () => {
    if (paying) return;
    setPaying(true);
    try {
      const amountCents = quotedTotalToCents(booking.quotedTotal);
      const currency = (
        (booking.currency || "SAR").toLowerCase() === "usd" ? "usd" : "sar"
      ) as "sar" | "usd";
      const result = await PaymentService.payWithApplePay({
        bookingId: booking.id,
        amountCents,
        currency,
        merchantDisplayName: "WELM",
        merchantCountryCode: "SA",
        cartItems: [
          {
            label: vehicleName || t("pay-rental-label"),
            amountCents,
          },
        ],
      });

      if (result.status === "canceled") {
        return;
      }
      if (result.status !== "success") {
        Alert.alert(
          t("pay-error-title"),
          result.error.message,
        );
        return;
      }

      await confirmWelmBookingPayment({
        bookingId: booking.id,
        paymentIntentId: result.paymentIntentId,
        amountCents: result.amountCents,
        currency: result.currency,
      });

      await queryClient.invalidateQueries({ queryKey: WELM_BOOKINGS_QUERY_KEY });
      Alert.alert(
        t("pay-success-title"),
        t("pay-success-message", {
          total: booking.quotedTotal,
          currency: t("common:currency"),
        }),
      );
    } catch (error) {
      Alert.alert(
        t("pay-error-title"),
        error instanceof Error ? error.message : t("common:error"),
      );
    } finally {
      setPaying(false);
    }
  }, [booking, paying, queryClient, t, vehicleName]);

  const onSkipPay = useCallback(async () => {
    if (paying) return;
    setPaying(true);
    try {
      await skipWelmBookingPayment(booking.id);
      await queryClient.invalidateQueries({ queryKey: WELM_BOOKINGS_QUERY_KEY });
      Alert.alert(
        t("pay-success-title"),
        t("pay-success-message", {
          total: booking.quotedTotal,
          currency: t("common:currency"),
        }),
      );
    } catch (error) {
      Alert.alert(
        t("pay-error-title"),
        error instanceof Error ? error.message : t("common:error"),
      );
    } finally {
      setPaying(false);
    }
  }, [booking.id, booking.quotedTotal, paying, queryClient, t]);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress?.(booking.id)}
      className="rounded-2xl border border-border bg-white p-4 active:opacity-90"
    >
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1">
          <AppText variant="label" numberOfLines={1}>
            {vehicleName}
          </AppText>
          <AppText variant="caption" muted className="mt-1">
            {t("date-range", {
              start: booking.startAt.slice(0, 10),
              end: booking.endAt.slice(0, 10),
            })}
          </AppText>
          <AppText variant="caption" muted className="mt-1">
            {t("days-total", {
              days: booking.quotedDays,
              total: booking.quotedTotal,
              currency: t("common:currency"),
            })}
          </AppText>
          {booking.withoutDeposit ? (
            <AppText variant="caption" muted className="mt-1">
              {t("no-deposit")}
            </AppText>
          ) : null}
          {booking.deliveryLocation ? (
            <AppText variant="caption" muted numberOfLines={1} className="mt-1">
              {booking.deliveryLocation.address
                ? t("delivery-to", { location: booking.deliveryLocation.address })
                : t("delivery")}
            </AppText>
          ) : null}
        </View>
        <View className="rounded-full bg-primaryMuted px-2.5 py-1">
          <AppText variant="caption" className="text-primaryDeep">
            {t(`status.${booking.status}`)}
          </AppText>
        </View>
      </View>
      <BookingStatusTimeline steps={booking.timeline} />
      {needsPay ? (
        <View className="mt-3 gap-2" onStartShouldSetResponder={() => true}>
          <AppText variant="caption" className="text-amber-800">
            {t("pay-awaiting-hint")}
          </AppText>
          <ApplePayButton onPress={() => void onPay()} loading={paying} />
          {__DEV__ ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("pay-skip")}
              disabled={paying}
              onPress={() => void onSkipPay()}
              className="h-11 items-center justify-center rounded-xl border border-border active:opacity-70"
            >
              <AppText variant="caption" className="text-textMuted">
                {t("pay-skip")}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {canCancel ? (
        <View className="mt-3" onStartShouldSetResponder={() => true}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("cancel-booking")}
            disabled={cancelling}
            onPress={onCancel}
            className={`h-11 items-center justify-center rounded-xl border border-danger ${
              cancelling ? "opacity-50" : "active:opacity-70"
            }`}
          >
            <AppText variant="caption" className="text-danger">
              {cancelling ? t("cancelling") : t("cancel-booking")}
            </AppText>
          </Pressable>
        </View>
      ) : null}
    </Pressable>
  );
});
