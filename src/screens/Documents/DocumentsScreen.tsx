import React, { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Screen } from "../../components/common/Screen";
import { AppIcon } from "../../components/icons/AppIcon";
import { StackScreenHeader } from "../../components/layout/StackScreenHeader";
import { SelectSheet } from "../../components/sheets/SelectSheet";
import { AppText } from "../../components/typography/AppText";
import {
  pickIdImageFromCamera,
  pickIdImageFromLibrary,
} from "../../features/auth/profile/pick-id-image";
import {
  daysUntilExpiry,
  documentExpiryState,
  maskDocumentNumber,
  uploadWelmDocument,
  useWelmDocuments,
  WELM_DOCUMENTS_QUERY_KEY,
  type WelmDocument,
  type WelmDocumentType,
} from "../../features/documents";
import { apiErrorMessage, isEndpointMissing } from "../../lib/api-error";
import type { RootStackParamList } from "../../navigation/types";
import { colors } from "../../theme/colors";
import { DocumentCard, type DocumentBadgeTone } from "./components/DocumentCard";

type Props = NativeStackScreenProps<RootStackParamList, "Documents">;

const DOCUMENT_TYPES: WelmDocumentType[] = [
  "driving_license",
  "national_id",
  "passport",
];

const TITLE_KEY: Record<WelmDocumentType, string> = {
  driving_license: "driving-license",
  national_id: "id-card",
  passport: "passport",
};

const NUMBER_KEY: Record<WelmDocumentType, string> = {
  driving_license: "license-number",
  national_id: "id-number",
  passport: "passport-number",
};

function formatDate(value: string, language: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  try {
    return new Intl.DateTimeFormat(language.startsWith("ar") ? "ar-SA-u-ca-gregory" : "en-GB", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(date);
  } catch {
    return value.slice(0, 10);
  }
}

export function DocumentsScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation(["documents", "common"]);
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { documents, isLoading, isError, refetch } = useWelmDocuments();
  const [uploading, setUploading] = useState<WelmDocumentType | null>(null);
  const [typeSheetOpen, setTypeSheetOpen] = useState(false);

  const upload = useCallback(
    async (type: WelmDocumentType, from: "camera" | "library") => {
      const picked =
        from === "camera"
          ? await pickIdImageFromCamera()
          : await pickIdImageFromLibrary();
      if (!picked.ok) {
        if (picked.reason === "denied") {
          Alert.alert(
            t("upload-error-title"),
            t(from === "camera" ? "camera-denied" : "library-denied"),
          );
        } else if (picked.reason === "unavailable") {
          Alert.alert(t("upload-error-title"), t("picker-unavailable"));
        }
        return;
      }

      setUploading(type);
      try {
        await uploadWelmDocument(type, picked.uri);
        await queryClient.invalidateQueries({
          queryKey: WELM_DOCUMENTS_QUERY_KEY,
        });
        Alert.alert(t("upload-success-title"), t("upload-success"));
      } catch (error) {
        Alert.alert(
          t("upload-error-title"),
          isEndpointMissing(error)
            ? t("upload-unavailable")
            : (apiErrorMessage(error) ?? t("upload-error")),
        );
      } finally {
        setUploading(null);
      }
    },
    [queryClient, t],
  );

  const chooseSource = useCallback(
    (type: WelmDocumentType) => {
      Alert.alert(t(TITLE_KEY[type]), t("source-subtitle"), [
        {
          text: t("source-camera"),
          onPress: () => {
            void upload(type, "camera");
          },
        },
        {
          text: t("source-library"),
          onPress: () => {
            void upload(type, "library");
          },
        },
        { text: t("common:cancel"), style: "cancel" },
      ]);
    },
    [t, upload],
  );

  const describe = (doc: WelmDocument) => {
    const expiry = documentExpiryState(doc.expiryDate);
    const days = daysUntilExpiry(doc.expiryDate);

    let badgeLabel = t(`status.${doc.status}`);
    let badgeTone: DocumentBadgeTone =
      doc.status === "verified"
        ? "success"
        : doc.status === "rejected"
          ? "danger"
          : doc.status === "pending"
            ? "warning"
            : "neutral";
    // An expired document outranks whatever review status it has.
    if (expiry === "expired") {
      badgeLabel = t("status.expired");
      badgeTone = "danger";
    } else if (expiry === "expiring") {
      badgeLabel = t("status.expiring");
      badgeTone = "warning";
    }

    let detailLabel: string | undefined;
    let detailTone: "muted" | "warning" | "danger" = "muted";
    if (doc.expiryDate && expiry !== "unknown") {
      const date = formatDate(doc.expiryDate, i18n.language);
      if (expiry === "expired") {
        detailLabel = t("expired-on", { date });
        detailTone = "danger";
      } else if (expiry === "expiring") {
        detailLabel = t("expires-in", { count: days ?? 0, date });
        detailTone = "warning";
      } else {
        detailLabel = t("expires-on", { date });
      }
    } else if (doc.uploadedAt) {
      detailLabel = t("uploaded-at", {
        date: formatDate(doc.uploadedAt, i18n.language),
      });
    }

    return { badgeLabel, badgeTone, detailLabel, detailTone };
  };

  return (
    <Screen
      edges={[]}
      className="bg-background"
      contentClassName="pt-2"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      header={
        <StackScreenHeader
          title={t("title")}
          onBack={() => navigation.goBack()}
          leading={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common:a11y.notifications")}
              onPress={() => navigation.navigate("Notifications")}
              className="h-11 w-11 items-center justify-center rounded-full bg-background active:opacity-70"
            >
              <AppIcon name="bell" size={20} color={colors.text} />
            </Pressable>
          }
        />
      }
    >
      {isLoading ? (
        <View className="items-center py-16">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : isError ? (
        <View className="mb-3 items-center gap-3 rounded-xl border border-border bg-white px-4 py-8">
          <AppText variant="body" muted className="text-center">
            {t("load-error")}
          </AppText>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void refetch();
            }}
            className="rounded-pill bg-primary px-5 py-2 active:opacity-80"
          >
            <AppText variant="caption" className="text-white">
              {t("common:retry")}
            </AppText>
          </Pressable>
        </View>
      ) : documents.length === 0 ? (
        <View className="mb-3 items-center gap-3 rounded-xl border border-border bg-white px-4 py-8">
          <AppText variant="body" muted className="text-center">
            {t("empty")}
          </AppText>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("CompleteIdentity")}
            className="rounded-pill bg-primary px-5 py-2 active:opacity-80"
          >
            <AppText variant="caption" className="text-white">
              {t("complete-profile")}
            </AppText>
          </Pressable>
        </View>
      ) : (
        documents.map((doc) => {
          const view = describe(doc);
          return (
            <DocumentCard
              key={doc.type}
              title={t(TITLE_KEY[doc.type])}
              badgeLabel={view.badgeLabel}
              badgeTone={view.badgeTone}
              numberLabel={
                doc.number
                  ? t(NUMBER_KEY[doc.type], {
                      number: maskDocumentNumber(doc.number),
                    })
                  : t("number-missing")
              }
              detailLabel={view.detailLabel}
              detailTone={view.detailTone}
              updateLabel={t("update")}
              busy={uploading === doc.type}
              onUpdate={() => chooseSource(doc.type)}
            />
          );
        })
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("upload-new")}
        disabled={uploading !== null}
        onPress={() => setTypeSheetOpen(true)}
        className={`mt-1 h-[54px] flex-row items-center justify-center rounded-pill border border-dashed border-primary bg-primary/5 ${
          uploading !== null ? "opacity-50" : "active:opacity-80"
        }`}
      >
        <AppText variant="label" className="text-primary">
          {t("upload-new")}
        </AppText>
        <View className="ms-2">
          <AppIcon name="plus" size={16} color={colors.primary} />
        </View>
      </Pressable>

      <SelectSheet
        visible={typeSheetOpen}
        title={t("choose-type")}
        options={DOCUMENT_TYPES.map((type) => ({
          value: type,
          label: t(TITLE_KEY[type]),
        }))}
        onSelect={(value) => {
          // Let the sheet close before the native picker alert opens.
          setTimeout(() => chooseSource(value as WelmDocumentType), 350);
        }}
        onClose={() => setTypeSheetOpen(false)}
        closeLabel={t("common:cancel")}
      />
    </Screen>
  );
}
