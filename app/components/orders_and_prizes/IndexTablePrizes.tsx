import { IOrder, IOrderAndPrize } from "app/definitions/types";
import { useState } from "react";
import { CustomEmptyState } from "..";
import { ButtonVariant } from "app/constants/enums";
import { useAppBridge } from "@shopify/app-bridge-react";
import { PAYMENT_STATUS_LABELS } from "app/constants";
import { capitalize } from "app/utils";

interface IndexTablePrizesProps {
  orders: (IOrderAndPrize &
    Pick<IOrder, "orderNumber" | "gameToken" | "hmac" | "gameLink">)[];
}

const IndexTablePrizes = ({ orders }: IndexTablePrizesProps) => {
  const shopify = useAppBridge();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<
    | (IOrderAndPrize &
        Pick<IOrder, "orderNumber" | "gameToken" | "hmac" | "gameLink">)
    | null
  >(null);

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

  const [sortValue, setSortValue] = useState(sortOptions[1].value);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredOrders = orders.filter(
    (
      o: Pick<
        IOrderAndPrize,
        "remainingCredit" | "order" | "prizes" | "status"
      > &
        Pick<IOrder, "orderNumber">,
    ) => {
      const query = normalizedQuery.toLowerCase();
      const prizeText =
        Array.isArray(o.prizes) && o.prizes.length > 0
          ? o.prizes.join(", ").toLowerCase()
          : "none";

      return (
        o.orderNumber.toString().includes(query) ||
        o.order.customerName.toLowerCase().includes(query) ||
        o.order.amountSpent.toString().includes(query) ||
        prizeText.includes(query) ||
        o.remainingCredit.toString().includes(query) ||
        PAYMENT_STATUS_LABELS[o.status]?.includes(query)
      );
    },
  );

  const sortedOrders = [...filteredOrders].sort(
    (
      a: Pick<IOrderAndPrize, "remainingCredit" | "order"> &
        Pick<IOrder, "orderNumber">,
      b: Pick<IOrderAndPrize, "remainingCredit" | "order"> &
        Pick<IOrder, "orderNumber">,
    ) => {
      const [field, direction] = (sortValue || "order desc").split(" ");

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

  const handleOpen = () => {
    const openBtn = document.getElementById(
      "open-details-modal",
    ) as HTMLElement | null;
    openBtn?.click();
  };

  return (
    <s-section padding="none">
      <s-table>
        <s-grid slot="filters" gap="small-200" gridTemplateColumns="1fr auto">
          {/* Search Field */}
          <s-text-field
            value={searchQuery}
            onInput={(e) =>
              setSearchQuery((e.target as HTMLInputElement).value)
            }
            placeholder="Search in all orders"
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

            {/* SORT POPOVER */}
            <s-popover id="sort-popover">
              <s-stack gap="none">
                <s-box padding="small">
                  <s-choice-list
                    label="Sort by"
                    name="Sort by"
                    onChange={(e) => setSortValue(e.currentTarget.values[0])}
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

        {/* <s-divider /> */}

        {/* Table headers */}
        <s-table-header-row>
          <s-table-header>Order</s-table-header>
          <s-table-header>Customer Name</s-table-header>
          <s-table-header>Payment Status</s-table-header>
          <s-table-header format="numeric">Amount Spent</s-table-header>
          <s-table-header>Prizes Won</s-table-header>
          <s-table-header format="numeric">Remaining Credit</s-table-header>
          <s-table-header /> {/* Empty header for Action */}
        </s-table-header-row>

        {/* Table body */}
        <s-table-body>
          {sortedOrders.map((item) => {
            const rowDelegateId = `order-${item.orderNumber}-link`;
            return (
              <s-table-row key={item.orderNumber} clickDelegate={rowDelegateId}>
                <s-table-cell>
                  <strong># {item.orderNumber}</strong>
                </s-table-cell>

                <s-table-cell>
                  <s-link
                    id={rowDelegateId}
                    tone="neutral"
                    onClick={() => {
                      setSelectedOrder(item);
                      handleOpen();
                    }}
                  >
                    <s-text>{item.order.customerName}</s-text>
                  </s-link>
                </s-table-cell>
                <s-table-cell>
                  <s-badge tone="neutral" icon="enabled">
                    {capitalize(PAYMENT_STATUS_LABELS[item.status])}
                  </s-badge>
                </s-table-cell>
                <s-table-cell>$ {item.order.amountSpent}</s-table-cell>
                <s-table-cell>
                  {Array.isArray(item.prizes) && item.prizes.length > 0
                    ? (() => {
                        const maxLength = 30;
                        let currentLength = 0;

                        const visible: string[] = [];
                        const remaining: string[] = [];

                        item.prizes.forEach((prize) => {
                          const extraLength = visible.length > 0 ? 2 : 0; // for ", "
                          if (
                            currentLength + prize.length + extraLength <=
                            maxLength
                          ) {
                            visible.push(prize);
                            currentLength += prize.length + extraLength;
                          } else {
                            remaining.push(prize);
                          }
                        });

                        return (
                          <s-stack direction="inline" gap="small">
                            {visible.map((prize, idx) => (
                              <s-chip
                                key={idx}
                                color="base"
                                accessibilityLabel={prize}
                              >
                                {prize}
                              </s-chip>
                            ))}

                            {remaining.length > 0 && (
                              <s-text>+{remaining.length}</s-text>
                            )}
                          </s-stack>
                        );
                      })()
                    : "None"}
                </s-table-cell>
                <s-table-cell>
                  {item.remainingCredit} Credit
                  {item.remainingCredit !== 1 ? "s" : ""}
                </s-table-cell>
                {item.gameToken && item.hmac && (
                  <s-table-cell>
                    <s-button
                      disabled={item.remainingCredit === 0}
                      variant={ButtonVariant.Primary}
                      onClick={() => {
                        if (item.remainingCredit > 0) {
                          navigator.clipboard.writeText(item.gameLink);
                          shopify.toast.show("Link Copied!");
                        }
                      }}
                    >
                      Share Link To Claim Game Credits
                    </s-button>
                  </s-table-cell>
                )}
              </s-table-row>
            );
          })}
        </s-table-body>
      </s-table>
      {orders.length === 0 && <CustomEmptyState keyword="orders" />}
      <div style={{ display: "none" }}>
        <s-button
          id="open-details-modal"
          commandFor="order-details"
          command="--show"
        />
      </div>
      <s-modal
        id="order-details"
        heading={`Details for Order #${selectedOrder ? selectedOrder.orderNumber : ""}`}
        onHide={() => setSelectedOrder(null)}
      >
        {selectedOrder ? (
          <s-stack direction="block" gap="small">
            <s-text>
              <strong>Customer:</strong> {selectedOrder.order.customerName}
            </s-text>
            <s-text>
              <strong>Amount Spent: </strong>$ {selectedOrder.order.amountSpent}
            </s-text>
            <s-stack direction="inline" gap="small" alignItems="center">
              <s-text>
                <strong>Prizes won:</strong>
              </s-text>

              {selectedOrder.prizes.length > 0 ? (
                selectedOrder.prizes.map((prize, idx) => (
                  <s-chip key={idx} color="base" accessibilityLabel={prize}>
                    {prize}
                  </s-chip>
                ))
              ) : (
                <s-text>None</s-text>
              )}
            </s-stack>
            <s-divider />
            <s-stack
              direction="inline"
              justifyContent="space-between"
              alignItems="center"
            >
              <s-text>Remaining Credit: {selectedOrder.remainingCredit}</s-text>
              {selectedOrder.gameLink && (
                <s-button
                  disabled={selectedOrder.remainingCredit === 0}
                  variant={ButtonVariant.Primary}
                  onClick={() => {
                    navigator.clipboard.writeText(selectedOrder.gameLink);
                    shopify.toast.show("Game link copied!");
                  }}
                >
                  Copy Game Link
                </s-button>
              )}
            </s-stack>
          </s-stack>
        ) : (
          <s-text>No order selected</s-text>
        )}
      </s-modal>
    </s-section>
  );
};

export default IndexTablePrizes;
