import {
  IndexTable,
  useIndexResourceState,
  Text,
  Card,
  Button,
} from "@shopify/polaris";
import React, { FC } from "react";

type Order = {
  id: string;
  order: string;
  customer: string;
  amountSpent: string;
  prizeWon: string;
  remainingCredit: number;
};

const IndexTablePrizes: FC = () => {
  const orders: Order[] = [
    {
      id: "2030",
      order: "#2030",
      customer: "Customer Name 3",
      amountSpent: "$183.70",
      prizeWon: "Prize 1",
      remainingCredit: 0,
    },
    {
      id: "2028",
      order: "#2028",
      customer: "Customer Name 2",
      amountSpent: "$352.00",
      prizeWon: "Prize 1, Prize 3",
      remainingCredit: 1,
    },
    {
      id: "2025",
      order: "#2025",
      customer: "Customer Name 1",
      amountSpent: "$310.50",
      prizeWon: "Prize 2, Prize 3, ...",
      remainingCredit: 0,
    },
  ];

  const resourceName = {
    singular: "order",
    plural: "orders",
  };

  const { selectedResources, allResourcesSelected, handleSelectionChange } =
    useIndexResourceState(orders);

  const rowMarkup = orders.map(
    (
      { id, order, customer, amountSpent, prizeWon, remainingCredit },
      index,
    ) => (
      <IndexTable.Row
        id={id}
        key={id}
        selected={selectedResources.includes(id)}
        position={index}
      >
        <IndexTable.Cell>
          <Text variant="bodyMd" fontWeight="bold" as="span">
            {order}
          </Text>
        </IndexTable.Cell>
        <IndexTable.Cell>{customer}</IndexTable.Cell>
        <IndexTable.Cell>
          <Text as="span" alignment="end" numeric>
            {amountSpent}
          </Text>
        </IndexTable.Cell>
        <IndexTable.Cell>{prizeWon}</IndexTable.Cell>
        <IndexTable.Cell>
          <Text as="span">{remainingCredit} Credit</Text>
        </IndexTable.Cell>
        <IndexTable.Cell>
          <Button
            fullWidth
            disabled={remainingCredit === 0}
            variant="primary"
            size="medium"
          >
            Share Link To Claim Game Credits
          </Button>
        </IndexTable.Cell>
      </IndexTable.Row>
    ),
  );

  return (
    <Card padding="100">
      <IndexTable
        resourceName={resourceName}
        itemCount={orders.length}
        selectedItemsCount={
          allResourcesSelected ? "All" : selectedResources.length
        }
        onSelectionChange={handleSelectionChange}
        headings={[
          { title: "Order" },
          { title: "Customer Name" },
          { title: "Amount Spent", alignment: "end" },
          { title: "Prize Won" },
          { title: "Remaining Credit" },
          { title: "" }, // empty heading for button column
        ]}
      >
        {rowMarkup}
      </IndexTable>
    </Card>
  );
};

export default IndexTablePrizes;
