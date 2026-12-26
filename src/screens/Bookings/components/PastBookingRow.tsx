import React from "react";
import { Image, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AppIcon } from "../../../components/icons/AppIcon";
import { AppText } from "../../../components/typography/AppText";
import {
  bookingVehicleName,
  type WelmBookingDto,
} from "../../../features/bookings";
import { colors } from "../../../theme/colors";

export interface PastBookingRowProps {
  booking: WelmBookingDto;
  onPress?: (bookingId: string) => void;
  onRebook: (vehicleId: string) => void;
}

/** Closed request (rejected / cancelled) with the car from the booking. */
export function PastBookingRow({ booking, onPress, onRebook }: PastBookingRowProps) {
  const { t } = useTranslation("bookings");
  const photo = booking.vehicle?.photos?.[0]?.trim();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress?.(booking.id)}
      className="flex-row items-center rounded-2xl border border-border bg-white p-3 active:opacity-90"
    >
      {photo ? (
        <Image
          source={{ uri: photo }}
          className="h-[72px] w-[72px] rounded-xl"
          resizeMode="cover"
        />
      ) : (
        <View className="h-[72px] w-[72px] items-center justify-center rounded-xl bg-primaryMuted">
          <AppIcon name="calendar" size={22} color={colors.primary} />
        </View>
      )}
      <View className="ms-3 min-w-0 flex-1">
        <AppText variant="label" numberOfLines={1}>
          {bookingVehicleName(booking)}
        </AppText>
        <AppText variant="caption" muted className="mt-1">
          {t("date-range", {
            start: booking.startAt.slice(0, 10),
            end: booking.endAt.slice(0, 10),
          })}
        </AppText>
        <AppText variant="caption" muted className="mt-1">
          {t(`status.${booking.status}`)}
        </AppText>
      </View>
      {booking.vehicle ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("rebook")}
          onPress={() => onRebook(booking.vehicleId)}
          hitSlop={6}
          className="rounded-full border border-primary px-4 py-2 active:opacity-70"
        >
          <AppText variant="caption" className="text-primary">
            {t("rebook")}
          </AppText>
        </Pressable>
      ) : null}
    </Pressable>
  );
}
