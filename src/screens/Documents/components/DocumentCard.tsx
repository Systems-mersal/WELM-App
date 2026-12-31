import React from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { AppIcon } from "../../../components/icons/AppIcon";
import { AppText } from "../../../components/typography/AppText";
import { colors } from "../../../theme/colors";

export type DocumentBadgeTone = "success" | "warning" | "danger" | "neutral";

interface DocumentCardProps {
  title: string;
  badgeLabel: string;
  badgeTone: DocumentBadgeTone;
  /** e.g. "License No.: ****2948". */
  numberLabel: string;
  /** Expiry or upload line under the number. */
  detailLabel?: string;
  detailTone?: "muted" | "warning" | "danger";
  updateLabel: string;
  onUpdate: () => void;
  busy?: boolean;
}

const BADGE: Record<DocumentBadgeTone, { box: string; text: string }> = {
  success: { box: "bg-successBg", text: "text-success" },
  warning: { box: "bg-warning/15", text: "text-warning" },
  danger: { box: "bg-danger/10", text: "text-danger" },
  neutral: { box: "bg-border", text: "text-textMuted" },
};

export function DocumentCard({
  title,
  badgeLabel,
  badgeTone,
  numberLabel,
  detailLabel,
  detailTone = "muted",
  updateLabel,
  onUpdate,
  busy = false,
}: DocumentCardProps) {
  const badge = BADGE[badgeTone];
  const detailClass =
    detailTone === "danger"
      ? "text-danger"
      : detailTone === "warning"
        ? "text-warning"
        : "text-textMuted";

  return (
    <View className="mb-3 rounded-xl bg-white px-4 py-4">
      <View className="flex-row items-center justify-between gap-3">
        <AppText variant="subtitle" className="flex-1 text-start" numberOfLines={1}>
          {title}
        </AppText>
        <View className={`rounded-full px-2.5 py-1 ${badge.box}`}>
          <AppText variant="caption" className={badge.text}>
            {badgeLabel}
          </AppText>
        </View>
      </View>

      <View className="mt-4 flex-row items-center justify-between gap-3">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View className="h-[38px] w-[54px] items-center justify-center rounded-lg bg-primaryMuted">
            <AppIcon name="file-text" size={18} color={colors.primary} />
          </View>
          <View className="min-w-0 flex-1 items-start">
            <AppText variant="label" numberOfLines={1}>
              {numberLabel}
            </AppText>
            {detailLabel ? (
              <AppText variant="caption" className={`mt-0.5 ${detailClass}`}>
                {detailLabel}
              </AppText>
            ) : null}
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${updateLabel} — ${title}`}
          disabled={busy}
          onPress={onUpdate}
          className={`min-w-[72px] items-center rounded-full border border-border px-4 py-2 ${
            busy ? "opacity-50" : "active:opacity-70"
          }`}
        >
          {busy ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <AppText variant="caption">{updateLabel}</AppText>
          )}
        </Pressable>
      </View>
    </View>
  );
}
