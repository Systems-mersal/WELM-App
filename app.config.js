/**
 * Dynamic layer over app.json. Values that differ per build (or must not be
 * committed) come from the environment: locally from `.env`, on EAS from the
 * profile `env` in eas.json plus EAS secrets.
 *
 *   EAS_PROJECT_ID                 Expo project id (push tokens, EAS Build).
 *   GOOGLE_MAPS_ANDROID_API_KEY    Maps SDK for Android key (Home / details map).
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

module.exports = ({ config }) => {
  const easProjectId = (
    process.env.EAS_PROJECT_ID ||
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID ||
    ""
  ).trim();
  const androidMapsKey = (process.env.GOOGLE_MAPS_ANDROID_API_KEY || "").trim();

  const extra = { ...(config.extra ?? {}) };
  if (UUID.test(easProjectId)) {
    extra.eas = { ...(extra.eas ?? {}), projectId: easProjectId };
  }

  const android = { ...(config.android ?? {}) };
  if (androidMapsKey) {
    android.config = {
      ...(android.config ?? {}),
      googleMaps: { apiKey: androidMapsKey },
    };
  }

  return { ...config, extra, android };
};
