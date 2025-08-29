import { InlineStack } from "@shopify/polaris";

const AnnouncementBar = () => {
  const announcementData = {
    isEnabled: true,
    text: "Shop, Play and Win",
    backgroundColor: "#000000",
    textColor: "#FFFFFF",
  };

  if (!announcementData.isEnabled) return null;

  return (
    <div
      style={{
        backgroundColor: announcementData.backgroundColor,
        color: announcementData.textColor,
        paddingBlock: "12px",
        paddingInline: "16px",
        position: "sticky",
        top: 0,
        zIndex: 1000,
        width: "100%",
        borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
      }}
    >
      <InlineStack align="center">
        <span
          style={{
            fontWeight: "600",
            fontSize: "16px",
            textAlign: "center",
          }}
        >
          {announcementData.text}
        </span>
      </InlineStack>
    </div>
  );
};

export default AnnouncementBar;
