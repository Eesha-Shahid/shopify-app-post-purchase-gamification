import { useState } from "react";
import { useRevalidator } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { ButtonVariant } from "app/constants/enums";
import type { StoreConversion as StoreConversionData } from "app/api/conversion.server";

const REPORTS_SCOPE = "read_reports";

export const StoreConversion = ({
  conversion,
  isLoading,
}: {
  conversion: StoreConversionData | null;
  isLoading: boolean;
}) => {
  const shopify = useAppBridge();
  const { revalidate } = useRevalidator();
  const [isRequesting, setIsRequesting] = useState(false);

  const requestPermission = async () => {
    setIsRequesting(true);
    try {
      const { result } = await shopify.scopes.request([REPORTS_SCOPE]);
      if (result === "granted-all") revalidate();
    } catch (error) {
      console.error("Failed to request the reports permission", error);
      shopify.toast.show("Something went wrong. Please try again.", {
        isError: true,
      });
    } finally {
      setIsRequesting(false);
    }
  };

  const renderContent = () => {
    if (isLoading) return <s-text color="subdued">Loading...</s-text>;

    if (conversion?.status === "needs_permission") {
      return (
        <s-stack direction="block" gap="small" alignItems="start">
          <s-text>
            See how many store visits turn into orders while your campaigns are
            running. This needs permission to read your store&apos;s reports.
          </s-text>
          <s-button
            variant={ButtonVariant.Secondary}
            onClick={requestPermission}
            disabled={isRequesting}
          >
            {isRequesting ? "Waiting for permission..." : "Show conversion rate"}
          </s-button>
        </s-stack>
      );
    }

    if (conversion?.status !== "ok") {
      return (
        <s-text color="subdued">
          The conversion rate isn&apos;t available right now.
        </s-text>
      );
    }

    if (conversion.conversionRate === null) {
      return <s-text color="subdued">No store visits in this period.</s-text>;
    }

    return (
      <s-stack direction="block" gap="small-200">
        <s-text type="strong">{conversion.conversionRate.toFixed(2)}%</s-text>
        <s-text color="subdued">
          Share of {conversion.sessions.toLocaleString("en-US")} store visits
          that ended in an order
        </s-text>
      </s-stack>
    );
  };

  return <s-section heading="Store Conversion Rate">{renderContent()}</s-section>;
};
