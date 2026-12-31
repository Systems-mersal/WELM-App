import React, { useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppButton } from "../../components/buttons/AppButton";
import { AppText } from "../../components/typography/AppText";
import {
  computeExtrasTotal,
  computeLocalQuote,
  extraLineAmount,
  useWelmVehicleExtras,
  type WelmExtraDto,
} from "../../features/bookings";
import type { RootStackParamList } from "../../navigation/types";
import { useBookingDraftStore } from "../../stores/booking-draft-store";
import { colors } from "../../theme/colors";
import { BookingStepHeader } from "../shared/BookingStepHeader";
import { StickyBottomBar, ToggleSwitch } from "../shared/BookingUi";

type Props = NativeStackScreenProps<RootStackParamList, "BookingExtras">;

function localized(
  arabic: boolean,
  english: string | null | undefined,
  arabicText: string | null | undefined,
): string {
  const preferred = arabic ? arabicText : english;
  return (preferred ?? english ?? arabicText ?? "").trim();
}

export function BookingExtrasScreen({ navigation, route }: Props) {
  const { t, i18n } = useTranslation(["booking-extras", "common"]);
  const insets = useSafeAreaInsets();
  const arabic = i18n.language.startsWith("ar");
  const vehicleId = route.params.vehicleId;

  const { data, isPending, isError, refetch } = useWelmVehicleExtras(vehicleId);
  const extras = useMemo<WelmExtraDto[]>(() => data ?? [], [data]);

  const draftExtras = useBookingDraftStore((state) => state.extras);
  const setExtras = useBookingDraftStore((state) => state.setExtras);
  const setQuote = useBookingDraftStore((state) => state.setQuote);
  const quotedDays = useBookingDraftStore((state) => state.quotedDays);
  const quotedDailyRate = useBookingDraftStore((state) => state.quotedDailyRate);
  const days = Math.max(1, quotedDays);

  // Nothing is pre-selected: the customer opts in to every paid extra.
  const [selectedCodes, setSelectedCodes] = useState<string[]>(() =>
    draftExtras.map((extra) => extra.code),
  );

  const selected = useMemo(
    () => extras.filter((extra) => selectedCodes.includes(extra.code)),
    [extras, selectedCodes],
  );
  const totalExtras = computeExtrasTotal(selected, days);

  const toggleExtra = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const handleContinue = () => {
    setExtras(
      selected.map((extra) => ({
        code: extra.code,
        name: localized(arabic, extra.name, extra.nameAr),
        amount: extraLineAmount(extra, days),
      })),
    );
    // Estimate only. The review step replaces it with the server quote.
    setQuote(computeLocalQuote(quotedDailyRate, days, totalExtras));
    navigation.navigate("BookingReview", { vehicleId });
  };

  return (
    <View className="flex-1 bg-backgroundWarm">
      <BookingStepHeader
        step={t("step", { current: 2, total: 4 })}
        title={t("title")}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 140, paddingHorizontal: 24 }}
      >
        <AppText variant="body" muted className="mb-3 mt-1 text-start">
          {t("subtitle")}
        </AppText>

        {isPending ? (
          <View className="items-center py-16">
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : isError ? (
          <View className="items-center gap-3 rounded-xl bg-white px-4 py-8">
            <AppText variant="body" muted className="text-center">
              {t("load-error")}
            </AppText>
            <AppButton
              label={t("common:retry")}
              variant="outline"
              onPress={() => {
                void refetch();
              }}
              className="h-11"
            />
          </View>
        ) : extras.length === 0 ? (
          <View className="items-center rounded-xl bg-white px-4 py-10">
            <AppText variant="body" muted className="text-center">
              {t("empty")}
            </AppText>
          </View>
        ) : (
          extras.map((extra) => {
            const description = localized(
              arabic,
              extra.description,
              extra.descriptionAr,
            );
            return (
              <View
                key={extra.code}
                className="mb-3 flex-row items-center rounded-xl bg-white px-[18px] py-[18px]"
              >
                <View className="me-4 flex-1 items-start">
                  <AppText variant="label" className="text-start">
                    {localized(arabic, extra.name, extra.nameAr)}
                  </AppText>
                  {description ? (
                    <AppText variant="caption" muted className="mt-1 text-start">
                      {description}
                    </AppText>
                  ) : null}
                  <AppText variant="label" className="mt-1 text-primary">
                    {t(extra.unit === "per_day" ? "price-per-day" : "price-per-rental", {
                      amount: extra.amount,
                      currency: t("common:currency"),
                    })}
                  </AppText>
                </View>
                <ToggleSwitch
                  value={selectedCodes.includes(extra.code)}
                  onValueChange={() => toggleExtra(extra.code)}
                />
              </View>
            );
          })
        )}
      </ScrollView>

      <StickyBottomBar className="py-[26px]">
        <View className="flex-row items-center justify-between">
          <View className="items-start">
            <AppText variant="caption" muted>
              {t("total-extras")}
            </AppText>
            <AppText variant="title" className="text-primary">
              {totalExtras} {t("common:currency")}
            </AppText>
            <AppText variant="caption" muted className="mt-0.5">
              {t("vat-disclaimer")}
            </AppText>
          </View>
          <AppButton
            label={t("continue")}
            disabled={isPending}
            onPress={handleContinue}
            className="h-[58px] min-w-[161px] rounded-[29px]"
          />
        </View>
      </StickyBottomBar>
    </View>
  );
}
