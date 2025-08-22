import {
  IndexTable,
  useIndexResourceState,
  Text,
  Card,
  Button,
  IndexFilters,
  useSetIndexFiltersMode,
  TextField,
  ChoiceList,
  RangeSlider,
  useBreakpoints,
} from "@shopify/polaris";
import type { IndexFiltersProps } from "@shopify/polaris";
import React, { FC, useState, useCallback } from "react";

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

  // Sort options relevant to your data
  const sortOptions: IndexFiltersProps["sortOptions"] = [
    { label: "Order", value: "order asc", directionLabel: "Ascending" },
    { label: "Order", value: "order desc", directionLabel: "Descending" },
    { label: "Customer", value: "customer asc", directionLabel: "A-Z" },
    { label: "Customer", value: "customer desc", directionLabel: "Z-A" },
    {
      label: "Amount Spent",
      value: "amount asc",
      directionLabel: "Low to High",
    },
    {
      label: "Amount Spent",
      value: "amount desc",
      directionLabel: "High to Low",
    },
    {
      label: "Remaining Credit",
      value: "credit asc",
      directionLabel: "Low to High",
    },
    {
      label: "Remaining Credit",
      value: "credit desc",
      directionLabel: "High to Low",
    },
  ];

  const [sortSelected, setSortSelected] = useState<string[]>(["order asc"]);
  const { mode, setMode } = useSetIndexFiltersMode();

  // Search state
  const [queryValue, setQueryValue] = useState<string>("");

  // Required tabs for IndexFilters (minimal setup)
  const tabs = [
    {
      content: "All",
      index: 0,
      onAction: () => {},
      id: "all-orders",
    },
  ];
  const [selected, setSelected] = useState<number>(0);

  // Filter states
  const [prizeType, setPrizeType] = useState<string[] | undefined>(undefined);
  const [creditStatus, setCreditStatus] = useState<string[] | undefined>(
    undefined,
  );
  const [amountRange, setAmountRange] = useState<[number, number] | undefined>(
    undefined,
  );

  // Search handlers
  const handleFiltersQueryChange = useCallback(
    (value: string) => setQueryValue(value),
    [],
  );
  const handleQueryValueRemove = useCallback(() => setQueryValue(""), []);

  // Filter handlers
  const handlePrizeTypeChange = useCallback(
    (value: string[]) => setPrizeType(value),
    [],
  );
  const handleCreditStatusChange = useCallback(
    (value: string[]) => setCreditStatus(value),
    [],
  );
  const handleAmountRangeChange = useCallback(
    (value: [number, number]) => setAmountRange(value),
    [],
  );
  const handlePrizeTypeRemove = useCallback(() => setPrizeType(undefined), []);
  const handleCreditStatusRemove = useCallback(
    () => setCreditStatus(undefined),
    [],
  );
  const handleAmountRangeRemove = useCallback(
    () => setAmountRange(undefined),
    [],
  );

  const handleFiltersClearAll = useCallback(() => {
    handlePrizeTypeRemove();
    handleCreditStatusRemove();
    handleAmountRangeRemove();
    handleQueryValueRemove();
  }, [
    handlePrizeTypeRemove,
    handleCreditStatusRemove,
    handleAmountRangeRemove,
    handleQueryValueRemove,
  ]);

  // Handle save/cancel actions for filters
  const onHandleCancel = () => {
    // Reset to previous state or just close
  };

  const onHandleSave = async () => {
    // Handle save logic if needed
    await new Promise((resolve) => setTimeout(resolve, 1));
    return true;
  };

  // Filter definitions
  const filters = [
    {
      key: "prizeType",
      label: "Prize Type",
      filter: (
        <ChoiceList
          title="Prize Type"
          titleHidden
          choices={[
            { label: "Prize 1", value: "prize1" },
            { label: "Prize 2", value: "prize2" },
            { label: "Prize 3", value: "prize3" },
            { label: "Multiple Prizes", value: "multiple" },
          ]}
          selected={prizeType || []}
          onChange={handlePrizeTypeChange}
          allowMultiple
        />
      ),
      shortcut: true,
    },
    {
      key: "creditStatus",
      label: "Credit Status",
      filter: (
        <ChoiceList
          title="Credit Status"
          titleHidden
          choices={[
            { label: "Has Credits", value: "hasCredits" },
            { label: "No Credits", value: "noCredits" },
          ]}
          selected={creditStatus || []}
          onChange={handleCreditStatusChange}
          allowMultiple
        />
      ),
      shortcut: true,
    },
    {
      key: "amountRange",
      label: "Amount Spent Range",
      filter: (
        <RangeSlider
          label="Amount spent is between"
          labelHidden
          value={amountRange || [0, 500]}
          prefix="$"
          output
          min={0}
          max={1000}
          step={10}
          onChange={handleAmountRangeChange}
        />
      ),
    },
  ];

  // Applied filters
  const appliedFilters: IndexFiltersProps["appliedFilters"] = [];
  if (prizeType && !isEmpty(prizeType)) {
    const key = "prizeType";
    appliedFilters.push({
      key,
      label: disambiguateLabel(key, prizeType),
      onRemove: handlePrizeTypeRemove,
    });
  }
  if (creditStatus && !isEmpty(creditStatus)) {
    const key = "creditStatus";
    appliedFilters.push({
      key,
      label: disambiguateLabel(key, creditStatus),
      onRemove: handleCreditStatusRemove,
    });
  }
  if (amountRange) {
    const key = "amountRange";
    appliedFilters.push({
      key,
      label: disambiguateLabel(key, amountRange),
      onRemove: handleAmountRangeRemove,
    });
  }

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
      <IndexFilters
        sortOptions={sortOptions}
        sortSelected={sortSelected}
        queryValue={queryValue}
        queryPlaceholder="Search orders, customers..."
        onQueryChange={handleFiltersQueryChange}
        onQueryClear={() => setQueryValue("")}
        onSort={setSortSelected}
        filters={filters}
        appliedFilters={appliedFilters}
        onClearAll={handleFiltersClearAll}
        mode={mode}
        setMode={setMode}
        hideFilters={false}
        tabs={tabs}
        selected={selected}
        onSelect={setSelected}
        canCreateNewView={false}
        primaryAction={{
          type: "save",
          onAction: onHandleSave,
          disabled: false,
          loading: false,
        }}
        cancelAction={{
          onAction: onHandleCancel,
          disabled: false,
          loading: false,
        }}
      />
      <IndexTable
        condensed={useBreakpoints().smDown}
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

  // Helper functions
  function disambiguateLabel(key: string, value: string | any[]): string {
    switch (key) {
      case "amountRange":
        return `Amount spent between $${value[0]} - $${value[1]}`;
      case "prizeType":
        return (value as string[])
          .map((val) => {
            switch (val) {
              case "prize1":
                return "Prize 1";
              case "prize2":
                return "Prize 2";
              case "prize3":
                return "Prize 3";
              case "multiple":
                return "Multiple Prizes";
              default:
                return val;
            }
          })
          .join(", ");
      case "creditStatus":
        return (value as string[])
          .map((val) => {
            switch (val) {
              case "hasCredits":
                return "Has Credits";
              case "noCredits":
                return "No Credits";
              default:
                return val;
            }
          })
          .join(", ");
      default:
        return value as string;
    }
  }

  function isEmpty(value: string | string[]): boolean {
    if (Array.isArray(value)) {
      return value.length === 0;
    } else {
      return value === "" || value == null;
    }
  }
};

export default IndexTablePrizes;
