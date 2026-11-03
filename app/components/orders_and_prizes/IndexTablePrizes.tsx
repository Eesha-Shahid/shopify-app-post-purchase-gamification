/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { IOrder, IOrderAndPrize } from "app/definitions/types";
import { useState } from "react";
import {
  CustomEmptyState,
  OrderTableMarkup,
  OrderTableSkeleton,
} from "app/components";
import { useAppBridge } from "@shopify/app-bridge-react";
import { PAYMENT_STATUS_LABELS, SORT_MAP } from "app/constants";
import { capitalize } from "app/utils";
import { ButtonVariant, OrderSortValue, SortType } from "app/constants/enums";
import { IRootData } from "app/routes/app";
import { useRouteLoaderData } from "react-router";

export const formatDate = (date: string | Date, ianaTimezone: string) => {
  const d = new Date(date);

  const formatter = new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: ianaTimezone,
  });

  const parts = formatter.formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";

  const day = get("day");
  const month = get("month");
  const year = get("year");
  const hour = get("hour");
  const minute = get("minute");
  const dayPeriod = get("dayPeriod")?.toLowerCase();

  return `${day} ${month}, ${year} ${hour}:${minute} ${dayPeriod}`;
};
interface IndexTablePrizesProps {
  orders: (IOrderAndPrize &
    Pick<IOrder, "orderNumber" | "gameLink" | "customerID">)[];
  isLoading: boolean;
}

const IndexTablePrizes = ({ orders, isLoading }: IndexTablePrizesProps) => {
  const { shop, ianaTimezone } = useRouteLoaderData("routes/app") as IRootData;

  const shopify = useAppBridge();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<
    | (IOrderAndPrize &
        Pick<IOrder, "id" | "orderNumber" | "gameLink" | "customerID">)
    | null
  >(null);

  const [sortValue, setSortValue] = useState<OrderSortValue>(
    OrderSortValue.Order,
  );
  const [sortType, setSortType] = useState<SortType>(SortType.Descending);

  const SORT_TYPE_MAP: Record<
    OrderSortValue,
    "date" | "string" | "numeric" | "default"
  > = {
    [OrderSortValue.Order]: "default",
    [OrderSortValue.Customer]: "string",
    [OrderSortValue.SpentAmount]: "numeric",
    [OrderSortValue.RefundAmount]: "numeric",
    [OrderSortValue.Credit]: "numeric",
    [OrderSortValue.CreatedAt]: "date",
    [OrderSortValue.OrderStatus]: "string",
  };
  const sortOptions = SORT_MAP[SORT_TYPE_MAP[sortValue] ?? "default"];

  const getFilteredAndSortedOrders = () => {
    return orders
      .filter(
        (
          o: Pick<
            IOrderAndPrize,
            "remainingCredit" | "order" | "prizes" | "status" | "createdAt"
          > &
            Pick<IOrder, "orderNumber">,
        ) => {
          const query = searchQuery.trim().toLowerCase();
          const createdAtText = formatDate(
            o.createdAt,
            ianaTimezone,
          ).toLowerCase();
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
            createdAtText.includes(query) ||
            PAYMENT_STATUS_LABELS[o.status]?.includes(query)
          );
        },
      )
      .sort((a, b) => {
        if (!sortValue) return 0;

        const getField = (
          o: Pick<
            IOrderAndPrize,
            "remainingCredit" | "order" | "status" | "createdAt"
          > &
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
            case OrderSortValue.CreatedAt:
              return new Date(o.createdAt).getTime();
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
            disabled={isLoading}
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
              disabled={isLoading}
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
                      setSortValue(e.currentTarget.values[0] as OrderSortValue);
                      setSortType(SortType.Ascending);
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

        {/* Table headers */}
        <s-table-header-row>
          <s-divider />
          <s-table-header>Order</s-table-header>
          <s-table-header>Customer Name</s-table-header>
          <s-table-header>Order Status</s-table-header>
          <s-table-header format="numeric">Total Amount</s-table-header>
          <s-table-header format="numeric">Subtotal Amount</s-table-header>
          <s-table-header format="numeric">Refund Amount</s-table-header>
          {/* <s-table-header format="numeric">Amount Charged</s-table-header> */}
          <s-table-header>Prizes Won</s-table-header>
          <s-table-header format="numeric">Remaining Credit</s-table-header>
          <s-table-header>Created At</s-table-header>
          <s-table-header /> {/* Empty header for Action */}
        </s-table-header-row>

        {/* Table body */}
        <s-table-body>
          {isLoading ? (
            <OrderTableSkeleton />
          ) : (
            filteredAndSortedOrders.map((order) => (
              <OrderTableMarkup
                key={order.id}
                item={order}
                ianaTimezone={ianaTimezone}
                onClick={() => {
                  setSelectedOrder(order);
                  handleOpen();
                }}
              />
            ))
          )}
        </s-table-body>
      </s-table>
      {!isLoading && filteredAndSortedOrders.length === 0 && (
        <CustomEmptyState keyword="orders" />
      )}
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
              <strong>Customer:</strong>{" "}
              <a
                href={`https://admin.shopify.com/store/${shop}/customers/${selectedOrder.customerID}`}
                target="_blank"
                rel="noreferrer"
              >
                {selectedOrder.order.customerName}
              </a>
            </s-text>
            <s-text>
              <strong>Total Amount: </strong>${" "}
              {selectedOrder.order.spentAmount.toFixed(2)}
            </s-text>
            <s-text>
              <strong>Subtotal Amount: </strong>${" "}
              {selectedOrder.order.subtotalAmount.toFixed(2)}
            </s-text>
            <s-text>
              <strong>Refund Amount: </strong>${" "}
              {selectedOrder.order.refundAmount.toFixed(2)}
            </s-text>
            {/* <s-text>
              <strong>Amount Charged: </strong>${" "}
              {selectedOrder.totalAmountCharged.toFixed(2)}
            </s-text> */}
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
            <s-text>
              <strong>Created:</strong>{" "}
              {formatDate(selectedOrder.createdAt, ianaTimezone)}
            </s-text>
            <s-divider />
            <s-stack
              direction="inline"
              justifyContent="space-between"
              alignItems="center"
            >
              <s-text>Remaining Credit: {selectedOrder.remainingCredit}</s-text>

              <s-stack direction="inline" gap="small">
                <s-button
                  variant={ButtonVariant.Secondary}
                  onClick={() =>
                    window.open(
                      `https://admin.shopify.com/store/${shop}/orders/${selectedOrder.id}`,
                      "_blank",
                    )
                  }
                >
                  View Order
                </s-button>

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
          </s-stack>
        ) : (
          <s-text>No order selected</s-text>
        )}
      </s-modal>
    </s-section>
  );
};

export default IndexTablePrizes;
