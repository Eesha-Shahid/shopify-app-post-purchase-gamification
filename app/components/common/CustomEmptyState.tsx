const CustomEmptyState = ({ keyword, message }: { keyword: string, message?: string }) => {
  return (
    <s-section accessibilityLabel="Empty state section">
      <s-grid gap="base" justifyItems="center" paddingBlock="large-400">
        {/* <s-box maxInlineSize="200px" maxBlockSize="200px">
          <s-image
            aspectRatio='1/1'
            src="https://static.vecteezy.com/system/resources/thumbnails/007/746/382/small/drag-and-drop-add-document-file-button-concept-illustration-flat-design-eps10-modern-graphic-element-for-landing-page-empty-state-ui-infographic-icon-vector.jpg"
            alt="A stylized graphic of four characters, each holding a puzzle piece"
          />
        </s-box> */}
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
  )
}

export default CustomEmptyState;