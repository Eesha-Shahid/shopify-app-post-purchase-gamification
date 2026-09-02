/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useState } from "react";
import { CustomEmptyState } from "app/components";
import { SORT_MAP } from "app/constants";
import { capitalize } from "app/utils";
import { OrderSortValue, SortType } from "app/constants/enums";

const EmptyIndexTablePrizes = () => {
  const [searchQuery, setSearchQuery] = useState("");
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
          <s-table-header format="numeric">Spent Amount</s-table-header>
          <s-table-header format="numeric">Refund Amount</s-table-header>
          <s-table-header>Prizes Won</s-table-header>
          <s-table-header format="numeric">Remaining Credit</s-table-header>
          <s-table-header>Created At</s-table-header>
          <s-table-header /> {/* Empty header for Action */}
        </s-table-header-row>
      </s-table>
      <CustomEmptyState
        keyword="orders"
        message="Something went wrong loading this page. Please refresh or try again shortly."
      />
    </s-section>
  );
};

export default EmptyIndexTablePrizes;
