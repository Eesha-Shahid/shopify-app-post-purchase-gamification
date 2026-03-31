const CustomEmptyState = ({
  keyword,
  message,
}: {
  keyword: string;
  message?: string;
}) => {
  return (
    <s-section accessibilityLabel="Empty state section">
      <s-grid gap="base" justifyItems="center" paddingBlock="large-400">
        <s-grid justifyItems="center" gap="base">
          <s-stack alignItems="center">
            <s-heading>No {keyword} found</s-heading>
            <s-paragraph>
              {message ?? "Try changing the filters or search items"}
            </s-paragraph>
          </s-stack>
        </s-grid>
      </s-grid>
    </s-section>
  );
};

export default CustomEmptyState;
