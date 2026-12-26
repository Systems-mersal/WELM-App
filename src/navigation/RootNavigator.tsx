import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { BookingConfirmedScreen } from "../screens/BookingConfirmed/BookingConfirmedScreen";
import { BookingDetailScreen } from "../screens/BookingDetail/BookingDetailScreen";
import { BookingDatesScreen } from "../screens/BookingDates/BookingDatesScreen";
import { BookingDeliveryScreen } from "../screens/BookingDelivery/BookingDeliveryScreen";
import { BookingExtrasScreen } from "../screens/BookingExtras/BookingExtrasScreen";
import { BookingReviewScreen } from "../screens/BookingReview/BookingReviewScreen";
import { ChangePasswordScreen } from "../screens/ChangePassword/ChangePasswordScreen";
import { CreateAccountScreen } from "../screens/CreateAccount/CreateAccountScreen";
import { FavoritesScreen } from "../screens/Favorites/FavoritesScreen";
import { ForgotPasswordScreen } from "../screens/ForgotPassword/ForgotPasswordScreen";
import { AccountExistsScreen } from "../screens/AccountExists/AccountExistsScreen";
import { DocumentsScreen } from "../screens/Documents/DocumentsScreen";
import { LegalScreen } from "../screens/Legal/LegalScreen";
import { LinkMobileScreen } from "../screens/LinkMobile/LinkMobileScreen";
import { LocationRadiusScreen } from "../screens/LocationRadius/LocationRadiusScreen";
import { LocationRationaleScreen } from "../screens/LocationRationale/LocationRationaleScreen";
import { LoginScreen } from "../screens/Login/LoginScreen";
import { NotificationsScreen } from "../screens/Notifications/NotificationsScreen";
import { OnboardingScreen } from "../screens/Onboarding/OnboardingScreen";
import { OtpScreen } from "../screens/Otp/OtpScreen";
import { CompleteIdentityScreen } from "../screens/CompleteIdentity/CompleteIdentityScreen";
import { EditPersonalInfoScreen } from "../screens/EditPersonalInfo/EditPersonalInfoScreen";
import { ProfileGateScreen } from "../screens/ProfileGate/ProfileGateScreen";
import { SplashScreen } from "../screens/Splash/SplashScreen";
import { VehicleDetailsScreen } from "../screens/VehicleDetails/VehicleDetailsScreen";
import { MainTabNavigator } from "./MainTabNavigator";
import type { RootStackParamList } from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Splash"
      screenOptions={{ headerShown: false, animation: "fade" }}
    >
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="CreateAccount" component={CreateAccountScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="LinkMobile" component={LinkMobileScreen} />
      <Stack.Screen name="AccountExists" component={AccountExistsScreen} />
      <Stack.Screen name="Legal" component={LegalScreen} />
      <Stack.Screen name="Otp" component={OtpScreen} />
      <Stack.Screen name="ProfileGate" component={ProfileGateScreen} />
      <Stack.Screen name="CompleteIdentity" component={CompleteIdentityScreen} />
      <Stack.Screen name="EditPersonalInfo" component={EditPersonalInfoScreen} />
      <Stack.Screen name="MainTabs" component={MainTabNavigator} />
      <Stack.Screen name="VehicleDetails" component={VehicleDetailsScreen} />
      <Stack.Screen name="BookingDates" component={BookingDatesScreen} />
      <Stack.Screen name="BookingDelivery" component={BookingDeliveryScreen} />
      <Stack.Screen name="BookingExtras" component={BookingExtrasScreen} />
      <Stack.Screen name="BookingReview" component={BookingReviewScreen} />
      <Stack.Screen name="BookingConfirmed" component={BookingConfirmedScreen} />
      <Stack.Screen name="BookingDetail" component={BookingDetailScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Documents" component={DocumentsScreen} />
      <Stack.Screen name="Favorites" component={FavoritesScreen} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
      <Stack.Screen
        name="LocationRationale"
        component={LocationRationaleScreen}
        options={{ gestureEnabled: false }}
      />
      <Stack.Screen name="LocationRadius" component={LocationRadiusScreen} />
    </Stack.Navigator>
  );
}
