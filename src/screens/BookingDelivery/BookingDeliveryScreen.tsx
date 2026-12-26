import React, { useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import MapView, { Polygon } from "react-native-maps";
import { useTranslation } from "react-i18next";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppButton } from "../../components/buttons/AppButton";
import { Screen } from "../../components/common/Screen";
import { AppIcon } from "../../components/icons/AppIcon";
import { StackScreenHeader } from "../../components/layout/StackScreenHeader";
import { AppText } from "../../components/typography/AppText";
import { useWelmDeliveryArea } from "../../features/vehicles";
import {
  deliveryAreaRegion,
  deliveryShapes,
  isInsideDeliveryArea,
  type MapPoint,
} from "../../lib/delivery-area";
import {
  describePlace,
  requestForegroundLocation,
} from "../../lib/device-location";
import type { RootStackParamList } from "../../navigation/types";
import { useBookingDraftStore } from "../../stores/booking-draft-store";
import { colors } from "../../theme/colors";

type Props = NativeStackScreenProps<RootStackParamList, "BookingDelivery">;

const PIN_WIDTH = 28;
const PIN_HEAD = 28;
const PIN_STEM = 18;
const PIN_HEIGHT = PIN_HEAD + PIN_STEM;
const POINT_SPAN = 0.02;

/**
 * The customer moves the map so the pin sits where the car should be
 * delivered. Only points inside the branch's delivery area can be confirmed.
 */
export function BookingDeliveryScreen({ navigation, route }: Props) {
  const { t } = useTranslation(["booking-dates", "common"]);
  const { data: area, isPending, isError, refetch } = useWelmDeliveryArea(
    route.params.vehicleId,
  );
  const saved = useBookingDraftStore((state) => state.deliveryLocation);
  const setDeliveryLocation = useBookingDraftStore(
    (state) => state.setDeliveryLocation,
  );
  // The point picked before, if any: where the map opens.
  const [start] = useState(saved);
  const mapRef = useRef<MapView>(null);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const [point, setPoint] = useState<MapPoint | null>(
    saved ? { latitude: saved.latitude, longitude: saved.longitude } : null,
  );
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);

  const shapes = useMemo(() => (area ? deliveryShapes(area) : []), [area]);
  const initialRegion = useMemo(() => {
    if (!area) {
      return null;
    }
    if (start) {
      return {
        latitude: start.latitude,
        longitude: start.longitude,
        latitudeDelta: POINT_SPAN,
        longitudeDelta: POINT_SPAN,
      };
    }
    return deliveryAreaRegion(area);
  }, [area, start]);

  const current =
    point ??
    (initialRegion
      ? { latitude: initialRegion.latitude, longitude: initialRegion.longitude }
      : null);
  const inside = Boolean(area && current && isInsideDeliveryArea(area, current));

  const goToMyLocation = async () => {
    if (locating) {
      return;
    }
    setLocating(true);
    const result = await requestForegroundLocation();
    setLocating(false);
    if (result.ok) {
      mapRef.current?.animateToRegion(
        {
          latitude: result.latitude,
          longitude: result.longitude,
          latitudeDelta: POINT_SPAN,
          longitudeDelta: POINT_SPAN,
        },
        350,
      );
    }
  };

  const confirm = async () => {
    if (!current || !inside || saving) {
      return;
    }
    setSaving(true);
    const address = await describePlace(current.latitude, current.longitude);
    setDeliveryLocation({
      latitude: current.latitude,
      longitude: current.longitude,
      address,
    });
    setSaving(false);
    navigation.goBack();
  };

  const header = (
    <StackScreenHeader
      title={t("delivery-title")}
      onBack={() => navigation.goBack()}
    />
  );

  if (!area || !initialRegion) {
    return (
      <Screen
        scrollable={false}
        edges={["bottom"]}
        className="bg-white"
        contentClassName="items-center justify-center gap-3 px-6"
        header={header}
      >
        {isPending ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <>
            <AppText className="text-center">
              {isError ? t("common:error") : t("delivery-unavailable")}
            </AppText>
            {isError ? (
              <AppButton
                label={t("common:retry")}
                onPress={() => {
                  void refetch();
                }}
              />
            ) : null}
          </>
        )}
      </Screen>
    );
  }

  return (
    <Screen
      scrollable={false}
      edges={["bottom"]}
      className="bg-white"
      contentClassName="px-0"
      header={header}
    >
      <View
        style={styles.mapFrame}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          setMapSize((size) =>
            size.width === width && size.height === height
              ? size
              : { width, height },
          );
        }}
      >
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={initialRegion}
          pitchEnabled={false}
          rotateEnabled={false}
          toolbarEnabled={false}
          onRegionChangeComplete={(next) =>
            setPoint({ latitude: next.latitude, longitude: next.longitude })
          }
        >
          {shapes.map((shape, index) => (
            <Polygon
              key={`area-${index}`}
              coordinates={shape.outline}
              holes={shape.holes}
              strokeWidth={2}
              strokeColor={colors.primary}
              fillColor={`${colors.primary}22`}
            />
          ))}
        </MapView>
        {mapSize.width > 0 && mapSize.height > 0 ? (
          <View
            pointerEvents="none"
            style={[
              styles.pin,
              {
                left: mapSize.width / 2 - PIN_WIDTH / 2,
                top: mapSize.height / 2 - PIN_HEIGHT,
              },
            ]}
          >
            <View
              style={[
                styles.pinHead,
                { backgroundColor: inside ? colors.primary : colors.danger },
              ]}
            />
            <View
              style={[
                styles.pinStem,
                { backgroundColor: inside ? colors.primary : colors.danger },
              ]}
            />
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("delivery-my-location")}
          onPress={() => {
            void goToMyLocation();
          }}
          className="absolute bottom-3 end-3 h-11 w-11 items-center justify-center rounded-full border border-border bg-white active:opacity-70"
        >
          {locating ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <AppIcon name="crosshair" size={18} color={colors.primary} />
          )}
        </Pressable>
      </View>

      <View className="gap-3 px-6 pb-4 pt-4">
        <AppText
          variant="caption"
          className={`text-start ${inside ? "text-textMuted" : "text-danger"}`}
        >
          {inside ? t("delivery-hint") : t("delivery-outside")}
        </AppText>
        <AppButton
          label={t("delivery-confirm")}
          disabled={!inside}
          loading={saving}
          onPress={() => {
            void confirm();
          }}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  mapFrame: {
    flex: 1,
  },
  pin: {
    position: "absolute",
    zIndex: 3,
    elevation: 3,
    width: PIN_WIDTH,
    height: PIN_HEIGHT,
    alignItems: "center",
  },
  pinHead: {
    width: PIN_HEAD,
    height: PIN_HEAD,
    borderRadius: PIN_HEAD / 2,
    borderWidth: 3,
    borderColor: colors.white,
  },
  pinStem: {
    width: 3,
    height: PIN_STEM,
    marginTop: -1,
    borderRadius: 2,
  },
});
