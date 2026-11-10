import {
  SETUP_GUIDE_URL,
  BOOK_CALL_URL,
  GET_STARTED_VIDEO_ID,
} from "app/constants/onboarding";

export default function GetStartedModal({ id }: { id: string }) {
  return (
    <s-modal id={id} heading="🎉 Welcome to ShopXR! Let's Get Started.">
      <s-stack direction="block" gap="small">
        <div style={{ position: "relative", paddingTop: "56.25%", maxHeight: "260px", overflow: "hidden" }}>
          <iframe
            src={`https://www.youtube.com/embed/${GET_STARTED_VIDEO_ID}?cc_load_policy=0`}
            title="ShopXR Get Started"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "auto",
              minHeight: "100%",
              border: 0,
            }}
          />
        </div>
        <s-text>
          Watch this quick video to learn how to set up your first Spend &amp;
          Win campaign and start rewarding your customers.
        </s-text>
      </s-stack>
      <s-button slot="secondary-actions" href={SETUP_GUIDE_URL} target="_blank">
        View Setup Guides ↗
      </s-button>
      <s-button
        slot="primary-action"
        variant="primary"
        href={BOOK_CALL_URL}
        target="_blank"
      >
        Book a Free Setup Call With Our Team ↗
      </s-button>
    </s-modal>
  );
}