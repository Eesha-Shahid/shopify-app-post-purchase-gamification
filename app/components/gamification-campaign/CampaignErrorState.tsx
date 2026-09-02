import { PageLayout } from "app/components";

type CampaignErrorStateProps = {
  title?: string;
  heading: string;
  message: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  onBack: () => void;
  retryDisabled?: boolean;
};

const SkeletonBlock = ({
  width = "100%",
  height = "20px",
}: {
  width?: `${number}px` | `${number}%` | "0" | "auto";
  height?: `${number}px` | `${number}%` | "0" | "auto";
}) => (
  <s-box
    inlineSize={width}
    blockSize={height}
    background="subdued"
    borderRadius="base"
  />
);

const SkeletonSection = ({
  titleWidth = "40%",
  children,
}: {
  titleWidth?: `${number}px` | `${number}%` | `0` | 'auto';
  children: React.ReactNode;
}) => (
  <s-stack rowGap="large-200">
    <SkeletonBlock width={titleWidth} height="24px" />
    <s-box
      padding="large-200"
      background="base"
      borderRadius="large"
      borderWidth="base"
      borderColor="base"
    >
      <s-stack rowGap="large-400">{children}</s-stack>
    </s-box>
  </s-stack>
);

export default function CampaignErrorState({
  title = "Gamification Post Purchase Campaign",
  heading,
  message,
  onRetry,
  isRetrying = false,
  onBack,
  retryDisabled = false,
}: CampaignErrorStateProps) {
  return (
    <PageLayout
      title={title}
      showFooterPrimaryAction
      primaryAction={
        onRetry
          ? {
              content: isRetrying ? "Retrying..." : "Retry",
              accessibilityLabel: "Retry loading the page",
              onClick: onRetry,
              loading: isRetrying,
              disabled: retryDisabled,
            }
          : undefined
      }
      secondaryAction={{
        content: "Back to Campaigns",
        accessibilityLabel: "Back to Campaigns",
        onClick: onBack,
        disabled: isRetrying,
      }}
    >
      <s-stack gap="small">
        <s-banner tone="critical" heading={heading}>
          <s-text>{message}</s-text>
        </s-banner>

        <div className="flex flex-col gap-4 lg:flex-row lg:gap-4">
          <div className="flex-2">
            <s-stack rowGap="large-300">
              <SkeletonSection titleWidth="30%">
                <SkeletonBlock height="36px" />
              </SkeletonSection>
              <SkeletonSection titleWidth="35%">
                <SkeletonBlock width="250px" height="36px" />
              </SkeletonSection>
              <SkeletonSection titleWidth="45%">
                <SkeletonBlock width="200px" height="36px" />
              </SkeletonSection>
              <s-stack rowGap="small">
                <SkeletonBlock width="35%" height="24px" />
                <s-box borderRadius="large" borderWidth="base" borderColor="base" background="base">
                  <s-box padding="base large-300">
                    <s-stack rowGap="base">
                      <SkeletonBlock height="20px" width="60%" />
                      <SkeletonBlock height="20px" width="40%" />
                    </s-stack>
                  </s-box>
                  <s-divider />
                  <s-box padding="base large-300">
                    <SkeletonBlock height="20px" width="50%" />
                  </s-box>
                </s-box>
              </s-stack>
              <SkeletonSection titleWidth="40%">
                <s-stack direction="inline" gap="base">
                  <div className="flex-1"><SkeletonBlock height="36px" /></div>
                  <div className="flex-1"><SkeletonBlock height="36px" /></div>
                </s-stack>
              </SkeletonSection>
            </s-stack>
          </div>

          <div className="flex-1">
            <s-stack rowGap="large-300">
              <s-box padding="large-200" background="base" borderRadius="large" borderWidth="base" borderColor="base">
                <SkeletonBlock width="200px" height="36px" />
              </s-box>
              <s-box padding="large-200" background="base" borderRadius="large" borderWidth="base" borderColor="base">
                <s-stack alignItems="center" gap="base" paddingBlock="large">
                  <SkeletonBlock width="60%" height="24px" />
                  <s-box inlineSize="100%" blockSize="200px" background="subdued" borderRadius="base" />
                </s-stack>
              </s-box>
            </s-stack>
          </div>
        </div>
      </s-stack>
    </PageLayout>
  );
}