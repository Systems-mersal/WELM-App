import React from "react";
import { Image, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Badge } from "../../../components/common/Badge";
import { AppIcon } from "../../../components/icons/AppIcon";
import { AppText } from "../../../components/typography/AppText";
import {
  bookingProgress,
  bookingVehicleName,
  type WelmBookingDto,
} from "../../../features/bookings";
import { colors } from "../../../theme/colors";

export interface ActiveBookingCardProps {
  booking: WelmBookingDto;
  onPress?: (bookingId: string) => void;
}

/** Running rental: car photo and dates come from the booking itself. */
export function ActiveBookingCard({ booking, onPress }: ActiveBookingCardProps) {
  const { t } = useTranslation("bookings");
  const photo = booking.vehicle?.photos?.[0]?.trim();
  const progress = bookingProgress(booking);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress?.(booking.id)}
      className="overflow-hidden rounded-xl bg-white active:opacity-90"
    >
      <View className="relative">
        {photo ? (
          <Image
            source={{ uri: photo }}
            className="h-[160px] w-full"
            resizeMode="cover"
          />
        ) : (
          <View className="h-[160px] w-full items-center justify-center bg-primaryMuted">
            <AppIcon name="calendar" size={32} color={colors.primary} />
          </View>
        )}
        <View className="absolute start-4 top-4">
          <Badge label={t("active-now")} variant="success" />
        </View>
      </View>

      <View className="gap-3 p-4">
        <AppText variant="subtitle" numberOfLines={1}>
          {bookingVehicleName(booking)}
        </AppText>
        <AppText variant="caption" muted>
          {t("date-range", {
            start: booking.startAt.slice(0, 10),
            end: booking.endAt.slice(0, 10),
          })}
        </AppText>
        {booking.pickupLocation ? (
          <View className="flex-row items-center gap-1">
            <AppIcon name="map-pin" size={12} color={colors.textMuted} />
            <AppText variant="caption" muted numberOfLines={1} className="flex-1">
              {booking.pickupLocation}
            </AppText>
          </View>
        ) : null}
        <View className="h-2 overflow-hidden rounded-full bg-border">
          <View
            className="h-full rounded-full bg-primary"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </View>
      </View>
    </Pressable>
  );
}
