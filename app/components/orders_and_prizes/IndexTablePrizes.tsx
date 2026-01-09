import { IOrder, IOrderAndPrize } from "app/definitions/types";
import { useState } from "react";
import { CustomEmptyState } from "..";
import { ButtonVariant } from "app/constants/enums";
import { useAppBridge } from "@shopify/app-bridge-react";

interface IndexTablePrizesProps {
  orders: (IOrderAndPrize &
    Pick<IOrder, "orderNumber" | "gameToken" | "hmac">)[];
}

const IndexTablePrizes = ({ orders }: IndexTablePrizesProps) => {
  const shopify = useAppBridge();
  const [searchQuery, setSearchQuery] = useState("");

  const sortOptions = [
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

  const [sortValue, setSortValue] = useState(sortOptions[0].value);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredOrders = orders.filter(
    (
      o: Pick<IOrderAndPrize, "remainingCredit" | "order" | "prizes"> &
        Pick<IOrder, "orderNumber">
    ) => {
      const query = normalizedQuery.toLowerCase();
      const prizeText = Array.isArray(o.prizes) && o.prizes.length > 0
        ? o.prizes.join(", ").toLowerCase()
        : "none";

      return (
        o.orderNumber.toString().includes(query) ||
        o.order.customerName.toLowerCase().includes(query) ||
        o.order.amountSpent.toString().includes(query) ||
        prizeText.includes(query) ||
        o.remainingCredit.toString().includes(query)
      );
    }
  );

  const sortedOrders = [...filteredOrders].sort(
    (
      a: Pick<IOrderAndPrize, "remainingCredit" | "order"> &
        Pick<IOrder, "orderNumber">,
      b: Pick<IOrderAndPrize, "remainingCredit" | "order"> &
        Pick<IOrder, "orderNumber">,
    ) => {
      const [field, direction] = (sortValue || "order asc").split(" ");

      let aValue: number | string;
      let bValue: number | string;

      switch (field) {
        case "order":
          aValue = Number(a.orderNumber);
          bValue = Number(b.orderNumber);
          break;

        case "customer":
          aValue = a.order.customerName.toLowerCase();
          bValue = b.order.customerName.toLowerCase();
          break;

        case "amount":
          aValue = a.order.amountSpent;
          bValue = b.order.amountSpent;
          break;

        case "credit":
          aValue = a.remainingCredit;
          bValue = b.remainingCredit;
          break;

        default:
          aValue = "";
          bValue = "";
      }

      if (aValue < bValue) return direction === "asc" ? -1 : 1;
      if (aValue > bValue) return direction === "asc" ? 1 : -1;
      return 0;
    },
  );

  return (
    <s-section padding="none">
      <s-table>
        <s-grid slot="filters" gap="small-200" gridTemplateColumns="1fr auto">
          {/* Search Field */}
          <s-text-field
            value={searchQuery}
            onInput={(e) => setSearchQuery((e.target as HTMLInputElement).value)}
            placeholder="Search orders"
            labelAccessibilityVisibility="exclusive"
            icon="search"
          />

          <s-stack
            direction="inline"
            gap="small-200"
            alignItems="center"
            justifyContent="end"
          >
            {/* Filter icon button → tooltip + filter popover */}
            {/* <s-button
              icon="filter"
              variant="secondary"
              accessibilityLabel="Filter"
              interestFor="filter-tooltip"
              commandFor="filter-popover"
            /> */}

            {/* Sort icon button → tooltip + sort popover */}
            <s-button
              icon="sort"
              variant="secondary"
              accessibilityLabel="Sort"
              interestFor="sort-tooltip"
              commandFor="sort-popover"
            />

            {/* FILTER POPOVER */}
            {/* <s-popover id="filter-popover">
              <s-stack gap="none">
                <s-box padding="small">
                  <s-choice-list label="Status" name="Status">
                    <s-choice value="all" selected>
                      All
                    </s-choice>
                    <s-choice value="high-orders">High orders</s-choice>
                    <s-choice value="low-orders">Low orders</s-choice>
                  </s-choice-list>
                </s-box>

                <s-divider />

                <s-box padding="small">
                  <s-choice-list label="Email verified" name="Email verified">
                    <s-choice value="any" selected>
                      Any
                    </s-choice>
                    <s-choice value="verified">Verified</s-choice>
                    <s-choice value="unverified">Unverified</s-choice>
                  </s-choice-list>
                </s-box>
              </s-stack>
            </s-popover> */}

            {/* SORT POPOVER */}
            <s-popover id="sort-popover">
              <s-stack gap="none">
                <s-box padding="small">
                  <s-choice-list
                    label="Sort by"
                    name="Sort by"
                    onChange={(e) =>
                      setSortValue((e.currentTarget).values[0])
                    }
                  >
                    {sortOptions.map((option) => (
                      <s-choice
                        key={option.value}
                        value={option.value}
                        selected={sortValue === option.value}
                      >
                        {option.label} ({option.directionLabel})
                      </s-choice>
                    ))}
                  </s-choice-list>
                </s-box>
              </s-stack>
            </s-popover>
          </s-stack>
        </s-grid>

        {/* Table headers */}
        <s-table-header-row>
          <s-table-header>Order</s-table-header>
          <s-table-header>Customer Name</s-table-header>
          <s-table-header format="numeric">Amount Spent</s-table-header>
          <s-table-header>Prize Won</s-table-header>
          <s-table-header format="numeric">Remaining Credit</s-table-header>
          <s-table-header /> {/* Empty header for Action */}
        </s-table-header-row>

        {/* Table body */}
        <s-table-body>
          {sortedOrders.map((item) => (
            <s-table-row key={item.orderNumber}>
              <s-table-cell># {item.orderNumber}</s-table-cell>
              <s-table-cell>{item.order.customerName}</s-table-cell>
              <s-table-cell>$ {item.order.amountSpent}</s-table-cell>
              <s-table-cell>
                {Array.isArray(item.prizes) && item.prizes.length > 0
                  ? (() => {
                      const text = item.prizes.join(", ");
                      const maxLength = 30;
                      return text.length > maxLength
                        ? text.slice(0, maxLength) + "..."
                        : text;
                    })()
                  : "None"}
              </s-table-cell>
              <s-table-cell>
                {item.remainingCredit} Credit
                {item.remainingCredit !== 1 ? "s" : ""}
              </s-table-cell>
              {item.gameToken && item.hmac && (
                <s-table-cell>
                  {/* <s-button variant="primary">
                    Share Link To Claim Game Credits
                  </s-button> */}
                  <s-button
                    disabled={item.remainingCredit === 0}
                    variant={ButtonVariant.Primary}
                    onClick={() => {
                      if (item.remainingCredit > 0) {
                        navigator.clipboard.writeText(
                          `${import.meta.env.VITE_APP_URL}/?token=${item.gameToken}&hmac=${item.hmac}`,
                        );
                        shopify.toast.show("Link Copied!");
                      }
                    }}
                  >
                    Share Link To Claim Game Credits
                  </s-button>
                </s-table-cell>
              )}
            </s-table-row>
          ))}
        </s-table-body>
      </s-table>
      {orders.length === 0 && <CustomEmptyState keyword="orders" />}
    </s-section>
  );
};

export default IndexTablePrizes;
