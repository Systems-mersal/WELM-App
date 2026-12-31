import React, { memo } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { AppText } from "../typography/AppText";

export interface CategoryChipsProps {
  categories: Array<{ key: string; label: string }>;
  selectedKey: string;
  onSelect: (key: string) => void;
  className?: string;
}

export const CategoryChips = memo(function CategoryChips({
  categories,
  selectedKey,
  onSelect,
  className = "",
}: CategoryChipsProps) {
  return (
    <View className={`flex-row flex-wrap gap-2 ${className}`}>
      {categories.map((category) => {
        const selected = category.key === selectedKey;
        return (
          <Pressable
            key={category.key}
            onPress={() => onSelect(category.key)}
            className={`items-center justify-center rounded-full px-4 py-2 ${
              selected ? "bg-primary" : "border border-border bg-white"
            }`}
          >
            <AppText
              variant="caption"
              className={selected ? "text-white" : "text-text"}
            >
              {category.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
});

export interface HorizontalCategoryChipsProps extends CategoryChipsProps {
  variant?: "default" | "onDark";
}

export const HorizontalCategoryChips = memo(function HorizontalCategoryChips({
  variant = "default",
  ...props
}: HorizontalCategoryChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="items-center gap-2 px-6"
      className="-mx-6"
      style={{ flexGrow: 0 }}
    >
      {props.categories.map((category) => {
          const selected = category.key === props.selectedKey;
          const onDark = variant === "onDark";

          return (
            <Pressable
              key={category.key}
              onPress={() => props.onSelect(category.key)}
              className={`items-center justify-center rounded-full px-4 py-2 ${
                onDark
                  ? selected
                    ? "bg-white"
                    : "bg-white/15"
                  : selected
                    ? "bg-primary"
                    : "border border-border bg-white"
              }`}
            >
              <AppText
                variant="caption"
                className={
                  onDark
                    ? selected
                      ? "text-primary"
                      : "text-white"
                    : selected
                      ? "text-white"
                      : "text-text"
                }
              >
                {category.label}
              </AppText>
            </Pressable>
          );
        })}
    </ScrollView>
  );
});
