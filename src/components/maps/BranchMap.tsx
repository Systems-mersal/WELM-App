import React from "react";
import { Linking, Platform, Pressable, StyleSheet, View } from "react-native";
import MapView, { Marker } from "react-native-maps";

import { colors } from "../../theme/colors";
import { AppIcon } from "../icons/AppIcon";
import { AppText } from "../typography/AppText";

export interface BranchMapProps {
  latitude: number;
  longitude: number;
  /** Branch name: marker title and the label under the map. */
  label?: string;
  /** Accessibility label / hint for "open in maps". */
  openLabel: string;
  height?: number;
}

function mapsUrl(latitude: number, longitude: number, label?: string): string {
  const point = `${latitude},${longitude}`;
  if (Platform.OS === "ios") {
    const name = label ? `&q=${encodeURIComponent(label)}` : "";
    return `http://maps.apple.com/?ll=${point}${name}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${point}`;
}

/**
 * Small read-only map of a pickup branch. Gestures are off so it never
 * fights the page scroll; a tap opens the phone's maps app for directions.
 */
export function BranchMap({
  latitude,
  longitude,
  label,
  openLabel,
  height = 160,
}: BranchMapProps) {
  const open = () => {
    void Linking.openURL(mapsUrl(latitude, longitude, label)).catch(() => {
      // No maps app available: the embedded map still shows the place.
    });
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={openLabel}
      onPress={open}
      className="overflow-hidden rounded-xl border border-border bg-white active:opacity-90"
    >
      <View style={{ height }} pointerEvents="none">
        <MapView
          style={StyleSheet.absoluteFill}
          initialRegion={{
            latitude,
            longitude,
            latitudeDelta: 0.02,
            longitudeDelta: 0.02,
          }}
          scrollEnabled={false}
          zoomEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          toolbarEnabled={false}
        >
          <Marker
            coordinate={{ latitude, longitude }}
            title={label}
            pinColor={colors.primary}
          />
        </MapView>
      </View>
      <View className="flex-row items-center gap-2 px-4 py-3">
        <AppIcon name="map-pin" size={16} color={colors.primary} />
        <AppText variant="caption" className="flex-1 text-start" numberOfLines={2}>
          {label ?? openLabel}
        </AppText>
        <AppText variant="caption" className="text-primary">
          {openLabel}
        </AppText>
      </View>
    </Pressable>
  );
}
