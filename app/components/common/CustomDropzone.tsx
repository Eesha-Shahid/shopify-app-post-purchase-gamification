import { useState, useCallback } from "react";
import { AcceptedFileType } from "app/constants/enums";
import { isFileFormatValid } from "app/utils/file";
import { EXTENSION_TO_MIME, MIME_TO_EXTENSIONS } from "app/constants";
import { CustomDropZoneProps } from "./types";
import { Typography } from "app/components";
import { CallbackEvent } from "@shopify/polaris-types";

const CustomDropZone = ({
  label,
  acceptedTypes,
  onChange,
  value,
  error,
}: CustomDropZoneProps) => {
  const [file, setFile] = useState<File | null>(null);
  const [internalError, setInternalError] = useState<string | null>(null);
  const fileType =
    acceptedTypes.includes(AcceptedFileType.JPEG) ||
    acceptedTypes.includes(AcceptedFileType.PNG) || 
    acceptedTypes.includes(AcceptedFileType.WEBP)
      ? "image"
      : "file";

  const handleRemove = useCallback(() => {
    setFile(null);
    onChange?.(null);
  }, [onChange]);

  const handleDropZoneDrop = useCallback(
    (event: CallbackEvent<"s-drop-zone">) => {
      const acceptedFiles = event.currentTarget?.files || [];
      if (!acceptedFiles.length) return;
      const selected = acceptedFiles[0] || null;
      if (!isFileFormatValid(acceptedTypes, selected)) {
        setFile(null);
        setInternalError(`Invalid file format`);
        setTimeout(() => setInternalError(null), 3000);
        onChange?.(null);
      } else if (selected) {
        setFile(selected);
        onChange?.(selected);
      }
    },
    [onChange, acceptedTypes],
  );

  const renderThumbnailImage = (item: File | string | null) => {
    if (!item) return null;

    let isValidType: boolean = false;
    let src: File | string | null = null;

    if (typeof item === "object") {
      isValidType =
        fileType === "image"
          ? acceptedTypes.includes(item?.type as AcceptedFileType)
          : item?.type === "";
      src = window.URL.createObjectURL(item as File);
    } else if (typeof item === "string") {
      src = item;
      // eslint-disable-next-line no-useless-escape
      const extension = item.split(".").pop()?.split(/\#|\?/)[0].toLowerCase();
      const mimeType =
        EXTENSION_TO_MIME[extension as keyof typeof EXTENSION_TO_MIME];
      isValidType = mimeType ? acceptedTypes.includes(mimeType) : false;
    }
    if (!isValidType) return null;

    return (
      <s-stack justifyContent="center" alignItems="center">
        <div style={{ width: "100%" }}>
          <s-box minBlockSize="100px" minInlineSize="100%" overflow="hidden">
            <img
              alt="uploaded-img"
              src={src as string}
              style={{
                width: "100%",
                maxHeight: "180px",
                objectFit: "contain",
                display: "block",
              }}
            />
          </s-box>
        </div>
      </s-stack>
    );
  };

  const hasValue = value || file;

  return (
    <s-stack gap="small">
      {label && <Typography type="heading" text={label} size="sm" />}
      <div style={{ position: "relative" }}>
        <s-drop-zone
          accept={acceptedTypes
            .flatMap((type) => MIME_TO_EXTENSIONS[type] ?? [])
            .map((ext) => `.${ext}`)
            .join(", ")}
          onChange={handleDropZoneDrop}
          error={internalError ?? error}
        >
          {value
            ? renderThumbnailImage(value as string | null)
            : file && renderThumbnailImage(file)}
        </s-drop-zone>
        {hasValue && (
          <div
            style={{
              position: "absolute",
              top: "20px",
              right: "20px",
              cursor: "pointer",
              zIndex: 10,
            }}
          >
            <s-button
              type="button"
              variant="tertiary"
              tone="critical"
              onClick={() => handleRemove()}
            >
              <s-icon type="delete" color="base" />
            </s-button>
          </div>
        )}
      </div>
    </s-stack>
  );
};

export default CustomDropZone;
