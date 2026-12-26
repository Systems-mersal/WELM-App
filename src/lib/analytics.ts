import { addMonitoringBreadcrumb } from "./monitoring";

export type AnalyticsProps = Record<string, string | number | boolean | null>;

export type AnalyticsSink = {
  screen: (name: string) => void;
  event: (name: string, props?: AnalyticsProps) => void;
};

let sink: AnalyticsSink | null = null;

/**
 * Plug a product-analytics SDK in here (one call at startup). Until then
 * screens and events are kept only as crash-report breadcrumbs.
 * Never pass names, emails, phone numbers or ID numbers as props.
 */
export function setAnalyticsSink(next: AnalyticsSink | null): void {
  sink = next;
}

export function trackScreen(name: string): void {
  addMonitoringBreadcrumb("navigation", name);
  try {
    sink?.screen(name);
  } catch {
    // Analytics must never break navigation.
  }
}

export function trackEvent(name: string, props?: AnalyticsProps): void {
  addMonitoringBreadcrumb("event", name, props);
  try {
    sink?.event(name, props);
  } catch {
    // Analytics must never break the action it describes.
  }
}
