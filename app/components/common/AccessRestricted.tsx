import { Card, BlockStack, Text, Button } from "@shopify/polaris";

interface IAccessRestrictedProps {
  onClick: () => void;
}

const AccessRestricted = (props: IAccessRestrictedProps) => {
  return (
    <Card padding="800">
      <BlockStack gap="400" align="center">
        <div style={{ display: "flex", justifyContent: "center", width: "100%" }}>
          <img
            src="https://img.icons8.com/?size=100&id=119512&format=png&color=000000"
            alt="Access denied icon"
            style={{ width: "120px", height: "120px" }}
          />
        </div>
        <Text variant="headingLg" as="h1" alignment="center">
          Access Restricted
        </Text>
        <BlockStack gap={'200'}>
          <Text as="p" alignment="center">
            This page is inaccessible because your account does not have an active subscription.
          </Text>
          <Text as="p" alignment="center">
            To unlock access and continue using the app, please{' '}
            <Button variant='tertiary' onClick={props.onClick}>purchase a subscription</Button>
          </Text>
        </BlockStack>
      </BlockStack>
    </Card>
  );
};

export default AccessRestricted;
