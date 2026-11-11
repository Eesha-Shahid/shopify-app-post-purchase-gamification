import { PAYMENT_STATUS_LABELS } from "app/constants";
import { ButtonVariant, OrderStatus } from "app/constants/enums";
import { IOrder, IOrderAndPrize } from "app/definitions/types";
import { capitalize } from "app/utils";
import { formatDate } from "./IndexTablePrizes";

interface OrderTableMarkupProps {
  item: (IOrderAndPrize &
      Pick<IOrder, "orderNumber" | "gameLink">);
  onClick: () => void;
  ianaTimezone: string;
}

const OrderTableMarkup = ({ item, onClick, ianaTimezone }:  OrderTableMarkupProps) => {
  const rowDelegateId = `order-${item.orderNumber}-link`;
  const icon =
    item.status === OrderStatus.Cancelled
      ? "incomplete"
      : item.status === OrderStatus.PartiallyRefunded
        ? "in-progress"
        : "enabled";
  return (
    <s-table-row
      key={item.orderNumber}
      clickDelegate={rowDelegateId}
    >
      <s-table-cell>
        <strong># {item.orderNumber}</strong>
      </s-table-cell>

      <s-table-cell>
        <s-link
          id={rowDelegateId}
          tone="neutral"
          onClick={onClick}
        >
          <s-text>{item.order.customerName}</s-text>
        </s-link>
      </s-table-cell>
      <s-table-cell>
        <s-badge tone="neutral" icon={icon}>
          {capitalize(PAYMENT_STATUS_LABELS[item.status])}
        </s-badge>
      </s-table-cell>
      <s-table-cell>$ {item.order.spentAmount.toFixed(2)}</s-table-cell>
      <s-table-cell>$ {item.order.subtotalAmount.toFixed(2)}</s-table-cell>
      <s-table-cell>$ {item.order.refundAmount.toFixed(2)}</s-table-cell>
      {/* <s-table-cell>$ {item.totalAmountCharged.toFixed(2)}</s-table-cell> */}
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
      <s-table-cell>
        {formatDate(item.createdAt, ianaTimezone)}
      </s-table-cell>
      {item.gameLink && (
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
  )
}

export default OrderTableMarkup;