const OrderTableSkeleton = () => {
  return (
    <>
      {[0, 1, 2].map((index) => (
        <s-table-row key={`skeleton-${index}`}>
          {/* Order */}
          <s-table-cell>
            <s-box
              background="subdued"
              borderRadius="small-100"
              blockSize="16px"
              inlineSize="70%"
            />
          </s-table-cell>

          {/* Customer Name */}
          <s-table-cell>
            <s-box
              background="subdued"
              borderRadius="small-100"
              blockSize="16px"
              inlineSize="60%"
            />
          </s-table-cell>

          {/* Order Status */}
          <s-table-cell>
            <s-box
              background="subdued"
              borderRadius="large-100"
              blockSize="14px"
              inlineSize="50%"
            />
          </s-table-cell>

          {/* Total Amount (numeric, right-aligned) */}
          <s-table-cell>
            <s-stack direction="inline" justifyContent="end">
              <s-box
                background="subdued"
                borderRadius="small-100"
                blockSize="16px"
                inlineSize="40%"
              />
            </s-stack>
          </s-table-cell>

          {/* Subtotal Amount (numeric, right-aligned) */}
          <s-table-cell>
            <s-stack direction="inline" justifyContent="end">
              <s-box
                background="subdued"
                borderRadius="small-100"
                blockSize="16px"
                inlineSize="40%"
              />
            </s-stack>
          </s-table-cell>

          {/* Refund Amount (numeric, right-aligned) */}
          <s-table-cell>
            <s-stack direction="inline" justifyContent="end">
              <s-box
                background="subdued"
                borderRadius="small-100"
                blockSize="16px"
                inlineSize="40%"
              />
            </s-stack>
          </s-table-cell>

          {/* Amount Charged (numeric, right-aligned) */}
          {/* <s-table-cell>
            <s-stack direction="inline" justifyContent="end">
              <s-box
                background="subdued"
                borderRadius="small-100"
                blockSize="16px"
                inlineSize="40%"
              />
            </s-stack>
          </s-table-cell> */}

          {/* Prizes Won */}
          <s-table-cell>
            <s-box
              background="subdued"
              borderRadius="small-100"
              blockSize="14px"
              inlineSize="30%"
            />
          </s-table-cell>

          {/* Remaining Credit (numeric, right-aligned) */}
          <s-table-cell>
            <s-stack direction="inline" justifyContent="end">
              <s-box
                background="subdued"
                borderRadius="small-100"
                blockSize="16px"
                inlineSize="50%"
              />
            </s-stack>
          </s-table-cell>
        </s-table-row>
      ))}
    </>
  );
};

export default OrderTableSkeleton;