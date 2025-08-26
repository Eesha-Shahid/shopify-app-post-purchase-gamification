import type { TabProps } from "@shopify/polaris";
import { BlockStack, Tabs, Text } from "@shopify/polaris";
import React from "react";

interface CustomTabsProps {
  title?: string;
  options: TabProps[];
  currentValue: string | number;
  onChange: (value: string | number) => void;
  children?: React.ReactNode;
}

const CustomTabs = ({
  title,
  options,
  currentValue,
  onChange,
  children
}: CustomTabsProps) => {
  return (
    <BlockStack gap={'400'}>
      {title && (
        <Text as="h1" variant="headingMd" fontWeight="regular">
          {title}
        </Text>
      )}
      <div style={{ display: "flex" }}>
        <Tabs
          tabs={options}
          selected={options.findIndex((tab) => tab.content === currentValue)}
          onSelect={(selectedTabIndex: number) => {
            if (typeof currentValue === "string") {
              onChange(options[selectedTabIndex].content.toLowerCase());
            } else {
              onChange(selectedTabIndex);
            }
          }}
        >
          {children}
        </Tabs>
      </div>
      <style>
        {`
          .Polaris-Tabs__TabContainer {
            flex: 1 !important;
          }
          .Polaris-Tabs__Tab {
            justify-content: center;
            width: 100%;
          }
          .Polaris-Tabs__Outer {
            width: 100%;
          }
          .Polaris-Tabs__Tab--selected {
            border-radius: 12px !important;
            padding: 8px 16px !important;
          }           
        `}
      </style>
    </BlockStack>
  );
};

export default CustomTabs;
