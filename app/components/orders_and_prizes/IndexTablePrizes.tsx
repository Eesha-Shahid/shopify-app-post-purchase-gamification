/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { IOrder, IOrderAndPrize } from "app/definitions/types";
import { useState } from "react";
import { CustomEmptyState } from "..";
import {
  ButtonVariant,
  OrderStatus,
  OrderSortValue,
  SortType,
} from "app/constants/enums";
import { useAppBridge } from "@shopify/app-bridge-react";
import { PAYMENT_STATUS_LABELS, SORT_MAP } from "app/constants";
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

  const [sortValue, setSortValue] = useState<OrderSortValue>(
    OrderSortValue.Order,
  );
  const [sortType, setSortType] = useState<SortType>(SortType.Descending);

  const SORT_TYPE_MAP: Record<OrderSortValue, "date" | "string" | "numeric" | "default"> = {
    [OrderSortValue.Order]: "default",
    [OrderSortValue.Customer]: "string",
    [OrderSortValue.SpentAmount]: "numeric",
    [OrderSortValue.RefundAmount]: "numeric",
    [OrderSortValue.Credit]: "numeric",
    [OrderSortValue.OrderStatus]: "string"
  };
  const sortOptions = SORT_MAP[SORT_TYPE_MAP[sortValue] ?? "default"];

  const getFilteredAndSortedOrders = () => {
    return orders
      .filter(
        (
          o: Pick<
            IOrderAndPrize,
            "remainingCredit" | "order" | "prizes" | "status"
          > &
            Pick<IOrder, "orderNumber">,
        ) => {
          const query = searchQuery.trim().toLowerCase();
          const prizeText =
            Array.isArray(o.prizes) && o.prizes.length > 0
              ? o.prizes.join(", ").toLowerCase()
              : "none";

          return (
            o.orderNumber.toString().includes(query) ||
            o.order.customerName.toLowerCase().includes(query) ||
            o.order.spentAmount.toString().includes(query) ||
            o.order.refundAmount.toString().includes(query) ||
            prizeText.includes(query) ||
            o.remainingCredit.toString().includes(query) ||
            PAYMENT_STATUS_LABELS[o.status]?.includes(query)
          );
        },
      )
      .sort((a, b) => {
        if (!sortValue) return 0;

        const getField = (
          o: Pick<IOrderAndPrize, "remainingCredit" | "order" | "status"> &
            Pick<IOrder, "orderNumber">,
        ) => {
          switch (sortValue) {
            case OrderSortValue.Order:
              return Number(o.orderNumber);
            case OrderSortValue.Customer:
              return o.order.customerName.toLowerCase();
            case OrderSortValue.SpentAmount:
              return o.order.spentAmount;
            case OrderSortValue.RefundAmount:
              return o.order.refundAmount;
            case OrderSortValue.Credit:
              return o.remainingCredit;
            case OrderSortValue.OrderStatus:
              return o.status;
            default:
              return "";
          }
        };

        const fieldA = getField(a);
        const fieldB = getField(b);

        if (fieldA < fieldB) return sortType === SortType.Ascending ? -1 : 1;
        if (fieldA > fieldB) return sortType === SortType.Ascending ? 1 : -1;
        return 0;
      });
  };

  const filteredAndSortedOrders = getFilteredAndSortedOrders();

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
            autocomplete="off"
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
            {/* Sort icon button → tooltip + sort popover */}
            <s-button
              icon="sort"
              variant="secondary"
              accessibilityLabel="Sort"
              interestFor="sort-tooltip"
              commandFor="sort-popover"
            />
            <s-tooltip id="sort-tooltip">Sort by</s-tooltip>

            {/* SORT POPOVER */}
            <s-popover id="sort-popover">
              <s-stack gap="none" minInlineSize="150px">
                <s-box padding="small">
                  <s-choice-list
                    label="Sort by"
                    name="Sort by"
                    onChange={(e) => {
                      setSortValue(e.currentTarget.values[0] as OrderSortValue)
                      setSortType(SortType.Ascending)
                    }}
                  >
                    {Object.values(OrderSortValue).map((option) => (
                      <s-choice
                        key={option}
                        value={option}
                        selected={sortValue === option}
                      >
                        {capitalize(option)}
                      </s-choice>
                    ))}
                  </s-choice-list>
                </s-box>
                <s-divider />
                <s-box padding="small">
                  {sortOptions.map((option) => (
                    <div
                      key={option.value}
                      className={`sort-option flex items-center cursor-pointer my-1 ${
                        sortType === option.value ? "selected" : ""
                      }`}
                      onClick={() => setSortType(option.value)}
                    >
                      <s-icon
                        type={
                          option.value === SortType.Ascending
                            ? "arrow-up"
                            : "arrow-down"
                        }
                      />
                      {capitalize(option.label)}
                    </div>
                  ))}
                  <style>
                    {`
                    .sort-option {
                      padding: 5px 10px;
                      gap: 5px;
                      border-radius: 8px;
                      background-color: #fff;
                    }

                    .sort-option:hover {
                      background-color: #f1f1f1;
                    }

                    .sort-option.selected {
                      background-color: #ebebeb;
                      font-weight: 600;
                    }
                  `}
                  </style>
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
          <s-table-header>Order Status</s-table-header>
          <s-table-header format="numeric">Spent Amount</s-table-header>
          <s-table-header format="numeric">Refund Amount</s-table-header>
          <s-table-header>Prizes Won</s-table-header>
          <s-table-header format="numeric">Remaining Credit</s-table-header>
          <s-table-header /> {/* Empty header for Action */}
        </s-table-header-row>

        {/* Table body */}
        <s-table-body>
          {filteredAndSortedOrders.map((item) => {
            const rowDelegateId = `order-${item.orderNumber}-link`;
            const icon =
              item.status === OrderStatus.Cancelled
                ? "incomplete"
                : item.status === OrderStatus.PartiallyRefunded
                  ? "in-progress"
                  : "enabled";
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
                  <s-badge tone="neutral" icon={icon}>
                    {capitalize(PAYMENT_STATUS_LABELS[item.status])}
                  </s-badge>
                </s-table-cell>
                <s-table-cell>$ {item.order.spentAmount}</s-table-cell>
                <s-table-cell>$ {item.order.refundAmount}</s-table-cell>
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
              <strong>Spent Amount: </strong>$ {selectedOrder.order.spentAmount}
            </s-text>
            <s-text>
              <strong>Refund Amount: </strong>${" "}
              {selectedOrder.order.refundAmount}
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
