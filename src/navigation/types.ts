import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import type { CompositeNavigationProp, NavigatorScreenParams } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

export type MainTabParamList = {
  Home: undefined;
  Bookings: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  Login: undefined;
  Otp:
    | {
        phone?: string;
        email?: string;
        intent?: "signup" | "social" | "phone" | "profile-email" | "profile-phone";
        provider?: "apple" | "google";
        /** Present only when Tajeer is not production and SMTP is not wired. */
        debugCode?: string;
        /** Seconds before Resend is allowed (server cooldown). */
        resendIn?: number;
        /** The first send failed — show the error and allow Resend now. */
        sendFailed?: boolean;
      }
    | undefined;
  CreateAccount: undefined;
  ForgotPassword: { email?: string } | undefined;
  LinkMobile: { provider: "apple" | "google" };
  AccountExists: undefined;
  ProfileGate: undefined;
  CompleteIdentity: { phone?: string } | undefined;
  EditPersonalInfo: undefined;
  Legal: { kind: "terms" | "privacy" };
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  VehicleDetails: { vehicleId: string };
  BookingDates: { vehicleId: string };
  BookingDelivery: { vehicleId: string };
  BookingExtras: { vehicleId: string };
  BookingReview: { vehicleId: string };
  BookingConfirmed: { vehicleId?: string; bookingId?: string };
  BookingDetail: { bookingId: string };
  Notifications: undefined;
  Documents: undefined;
  Favorites: undefined;
  ChangePassword: undefined;
  LocationRationale: undefined;
  LocationRadius: undefined;
};

export type MainTabNavigationProp<T extends keyof MainTabParamList> =
  CompositeNavigationProp<
    BottomTabNavigationProp<MainTabParamList, T>,
    NativeStackNavigationProp<RootStackParamList>
  >;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
