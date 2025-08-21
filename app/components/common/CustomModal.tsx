import { Modal, TitleBar } from "@shopify/app-bridge-react";
import { Box, BlockStack, InlineStack, Button, Text, Divider } from "@shopify/polaris";
import type { ToneValue } from "app/constants/enums";

const CustomModal = ({ content, modal, children, actions }: { 
  content: {
    title: string,
    subtitle?: string,
  }
  modal: {
    open: boolean;
    setModal: (value: boolean) => void;
  }
  children?: React.ReactNode;
  actions?: {
    primary: {
      content: string;
      onAction: () => void;
      tone?: ToneValue.Critical | ToneValue.Success;
      loading?: boolean;
    },
    secondary?: {
      content?: string;
      onAction?: () => void;
    }
  }
}) => {
  const renderButtons = () => {
    if (!actions) return null;
    return (
      <InlineStack align="end" gap="400">
        <Button 
          onClick={() => {
            if (actions?.secondary?.onAction) {
              actions.secondary.onAction()
            }
            modal.setModal(false)
          }}>
          {actions.secondary?.content ?? 'Cancel'}
        </Button>
        <Button
          loading={actions.primary.loading}
          tone={actions.primary.tone}
          onClick={() => {
            actions.primary.onAction()
            modal.setModal(false)
          }}
          variant="primary"
        >
          {actions.primary.content}
        </Button>
      </InlineStack>
    )
  }

  return (
    <Modal open={modal.open} onHide={() => modal.setModal(false)}>
      <TitleBar title={content.title} />
      {children 
        ? <BlockStack>
            {children}
            <Divider/>
            <Box paddingBlock={'400'} paddingInline="400">
              {renderButtons()}
            </Box>
          </BlockStack>
        : <Box paddingBlock={'400'} paddingInline="400">
            <BlockStack gap='300'>
              <Text as='p'>{content.subtitle}</Text>
              <Divider/>
              {renderButtons()}
            </BlockStack>
          </Box>
      }
    </Modal>
  )
}

export default CustomModal;