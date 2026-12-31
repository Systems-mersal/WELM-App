import React from "react";
import { Pressable, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useRtl } from "../../hooks/useRtl";
import { colors } from "../../theme/colors";
import { fontFamily } from "../../theme/typography";
import { AppIcon } from "../icons/AppIcon";

export interface SearchBarProps {
  value?: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  onFilterPress?: () => void;
  className?: string;
  variant?: "home" | "explore";
}

export function SearchBar({
  value,
  onChangeText,
  placeholder = "",
  onFilterPress,
  className = "",
  variant = "home",
}: SearchBarProps) {
  const { t } = useTranslation("common");
  const { textAlign, writingDirection } = useRtl();
  const isHome = variant === "home";

  return (
    <View
      className={`flex-row items-center border border-border bg-white px-4 ${
        isHome ? "h-[54px] rounded-[16px] gap-3" : "h-[48px] rounded-[12px] gap-3"
      } ${className}`}
    >
      {isHome ? (
        <AppIcon name="search" size={20} color={colors.textMuted} />
      ) : (
        <AppIcon name="sliders" size={18} color={colors.textMuted} />
      )}

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        accessibilityLabel={placeholder || t("a11y.search")}
        className="flex-1 text-start text-[14px] text-text"
        style={{
          fontFamily: fontFamily.regular,
          fontSize: 14,
          textAlign,
          writingDirection,
        }}
      />

      {isHome && onFilterPress ? (
        <Pressable
          onPress={onFilterPress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t("a11y.filter")}
          className="rounded-[8px] bg-primary p-[6px]"
        >
          <AppIcon name="sliders" size={18} color={colors.white} />
        </Pressable>
      ) : null}

      {!isHome ? <AppIcon name="search" size={18} color={colors.textMuted} /> : null}
    </View>
  );
}
