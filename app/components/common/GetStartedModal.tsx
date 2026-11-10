import { useRef, useEffect, useState } from "react";
import {
  SETUP_GUIDE_URL,
  BOOK_CALL_URL,
  GET_STARTED_VIDEO_ID,
} from "app/constants/onboarding";

const VIDEO_SRC = `https://www.youtube.com/embed/${GET_STARTED_VIDEO_ID}?cc_load_policy=0`;

export default function GetStartedModal({ id }: { id: string }) {
  const modalRef = useRef<any>(null);
  const [videoSrc, setVideoSrc] = useState(VIDEO_SRC);

  useEffect(() => {
    const modalEl = modalRef.current;
    if (!modalEl) return;

    // Clearing the src is what actually stops playback — hiding the modal
    // visually does nothing to a still-loaded YouTube iframe underneath.
    const stopVideo = () => setVideoSrc("");
    const restoreVideo = () => setVideoSrc(VIDEO_SRC);

    // s-modal is built on the native <dialog> element, which fires "close"
    // regardless of how it was closed — X button, backdrop click, Escape key.
    modalEl.addEventListener("close", stopVideo);
    modalEl.addEventListener("show", restoreVideo);

    return () => {
      modalEl.removeEventListener("close", stopVideo);
      modalEl.removeEventListener("show", restoreVideo);
    };
  }, []);

  return (
    <s-modal
      id={id}
      ref={modalRef}
      heading="🎉 Welcome to ShopXR! Let's Get Started."
    >
      <s-stack direction="block" gap="small">
        <div
          style={{
            position: "relative",
            paddingTop: "56.25%",
            maxHeight: "260px",
            overflow: "hidden",
          }}
        >
          {videoSrc && (
            <iframe
              src={videoSrc}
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
          )}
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