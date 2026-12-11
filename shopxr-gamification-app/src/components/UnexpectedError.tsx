import { useTranslate } from "@tolgee/react";

const UnexpectedError = () => {
  const { t } = useTranslate();
  return (
    <p className="text-red-500 text-center mt-10">
      {t("common.unexpectedError")}
    </p>
  );
};

export default UnexpectedError;
