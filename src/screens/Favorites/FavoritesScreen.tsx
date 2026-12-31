import React from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { VehicleListRow } from "../../components/cards/VehicleListRow";
import { Screen } from "../../components/common/Screen";
import { AppIcon } from "../../components/icons/AppIcon";
import { StackScreenHeader } from "../../components/layout/StackScreenHeader";
import { AppText } from "../../components/typography/AppText";
import { useFavoriteVehicles } from "../../features/vehicles";
import type { RootStackParamList } from "../../navigation/types";
import { colors } from "../../theme/colors";

type Props = NativeStackScreenProps<RootStackParamList, "Favorites">;

export function FavoritesScreen({ navigation }: Props) {
  const { t } = useTranslation(["favorites", "common"]);
  const insets = useSafeAreaInsets();
  const { vehicles, count, isLoading, isError, refetch } = useFavoriteVehicles();

  let body: React.ReactNode;
  if (count === 0) {
    body = (
      <View className="items-center gap-2 rounded-xl border border-border bg-white px-4 py-10">
        <AppIcon name="heart" size={28} color={colors.textMuted} />
        <AppText variant="label" className="text-center">
          {t("empty")}
        </AppText>
        <AppText variant="caption" muted className="text-center">
          {t("empty-desc")}
        </AppText>
      </View>
    );
  } else if (isLoading) {
    body = (
      <View className="items-center py-16">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  } else if (isError) {
    body = (
      <View className="items-center gap-3 rounded-xl border border-border bg-white px-4 py-8">
        <AppText variant="body" muted className="text-center">
          {t("common:error")}
        </AppText>
        <Pressable
          accessibilityRole="button"
          onPress={refetch}
          className="rounded-pill bg-primary px-5 py-2 active:opacity-80"
        >
          <AppText variant="caption" className="text-white">
            {t("common:retry")}
          </AppText>
        </Pressable>
      </View>
    );
  } else if (vehicles.length === 0) {
    body = (
      <View className="items-center rounded-xl border border-border bg-white px-4 py-10">
        <AppText variant="body" muted className="text-center">
          {t("unavailable")}
        </AppText>
      </View>
    );
  } else {
    body = (
      <View className="gap-3">
        <AppText variant="caption" muted className="text-start">
          {t("count", { count: vehicles.length })}
        </AppText>
        {vehicles.map((vehicle) => (
          <VehicleListRow
            key={vehicle.id}
            vehicle={vehicle}
            onPress={(vehicleId) =>
              navigation.navigate("VehicleDetails", { vehicleId })
            }
          />
        ))}
      </View>
    );
  }

  return (
    <Screen
      edges={[]}
      className="bg-background"
      contentClassName="px-5 pt-4"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      header={
        <StackScreenHeader title={t("title")} onBack={() => navigation.goBack()} />
      }
    >
      {body}
    </Screen>
  );
}
