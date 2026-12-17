import { useRouteLoaderData } from "react-router";
import { DateTime } from "luxon";
import {
  CustomTextfield,
  PopoverDateField,
  CustomTimepicker,
  RadioRevealGroup,
  Typography,
} from "app/components";
import { ICouponAutoGenerateConfig } from "app/definitions/types";
import { useFieldSetter } from "app/hooks/useFieldSetter";
import { IRootData } from "app/routes/app";
import { NESTED_LABEL_STYLE } from "./couponFormStyles";

interface Props {
  value: ICouponAutoGenerateConfig;
  onChange: (value: ICouponAutoGenerateConfig) => void;
  hasSubscriptions: boolean;
}

const CouponEligibilityFields = ({ value, onChange, hasSubscriptions }: Props) => {
  const set = useFieldSetter(value, onChange);
  const { ianaTimezone } = useRouteLoaderData("routes/app") as IRootData;
  const zone = DateTime.now().setZone(ianaTimezone);
  const formattedAbbr = `GMT${zone.toFormat("ZZ")} ${ianaTimezone.split("/").pop()?.replace("_", " ") ?? ""}`;

  return (
    <>
      {hasSubscriptions && (
        <RadioRevealGroup
          label="Purchase Type"
          name="purchaseType"
          value={value.purchaseType}
          onChange={(v) => set("purchaseType", v)}
          options={[
            { value: "ONE_TIME", label: "One-time purchase" },
            { value: "SUBSCRIPTION", label: "Subscription" },
            { value: "BOTH", label: "Both" },
          ]}
        />
      )}

      {hasSubscriptions &&
        (value.purchaseType === "SUBSCRIPTION" || value.purchaseType === "BOTH") && (
          <RadioRevealGroup
            label="Recurring Payments For Subscriptions"
            name="recurringPayments"
            value={value.recurringPayments}
            onChange={(v) => set("recurringPayments", v)}
            options={[
              { value: "FIRST_PAYMENT_ONLY", label: "Apply to first payment only" },
              { value: "ALL_PAYMENTS", label: "Apply to all payments" },
              { value: "SET_NUMBER", label: "A set number of payments" },
            ]}
            reveal={{
              SET_NUMBER: (
                <>
                  <CustomTextfield
                    id="coupon-recurring-count"
                    label="Number of payments"
                    labelStyle={NESTED_LABEL_STYLE}
                    size="small"
                    type="number"
                    currentValue={value.recurringCycleLimit?.toString() ?? ""}
                    onChange={(v) => set("recurringCycleLimit", v === "" ? null : Number(v))}
                  />
                  <s-text color="subdued">Includes payment on first order.</s-text>
                </>
              ),
            }}
          />
        )}

      <RadioRevealGroup
        label="Minimum Purchase Requirements"
        name="minimumRequirementType"
        value={value.minimumRequirement.type}
        onChange={(type) =>
          set(
            "minimumRequirement",
            type === "NONE"
              ? { type: "NONE" }
              : type === "SUBTOTAL"
                ? { type: "SUBTOTAL", greaterThanOrEqualToSubtotal: 0 }
                : { type: "QUANTITY", greaterThanOrEqualToQuantity: 0 },
          )
        }
        options={[
          { value: "NONE", label: "No minimum requirements" },
          { value: "SUBTOTAL", label: "Minimum purchase amount" },
          { value: "QUANTITY", label: "Minimum quantity of items" },
        ]}
        reveal={{
          SUBTOTAL: (
            <>
              <CustomTextfield
                id="coupon-min-subtotal"
                label="Minimum purchase amount"
                labelStyle={NESTED_LABEL_STYLE}
                size="small"
                type="number"
                suffix="USD"
                currentValue={
                  value.minimumRequirement.type === "SUBTOTAL"
                    ? value.minimumRequirement.greaterThanOrEqualToSubtotal.toString()
                    : ""
                }
                onChange={(v) =>
                  set("minimumRequirement", {
                    type: "SUBTOTAL",
                    greaterThanOrEqualToSubtotal: v === "" ? 0 : Number(v),
                  })
                }
              />
              <s-text color="subdued">Applies only to selected collections.</s-text>
            </>
          ),
          QUANTITY: (
            <>
              <CustomTextfield
                id="coupon-min-quantity"
                label="Minimum quantity of items"
                labelStyle={NESTED_LABEL_STYLE}
                size="small"
                type="number"
                currentValue={
                  value.minimumRequirement.type === "QUANTITY"
                    ? value.minimumRequirement.greaterThanOrEqualToQuantity.toString()
                    : ""
                }
                onChange={(v) =>
                  set("minimumRequirement", {
                    type: "QUANTITY",
                    greaterThanOrEqualToQuantity: v === "" ? 0 : Number(v),
                  })
                }
              />
              <s-text color="subdued">Applies only to selected collections.</s-text>
            </>
          ),
        }}
      />

      <s-stack rowGap="small-100">
        <Typography type="heading" size="sm" text="Maximum Discount Uses" />
        <s-checkbox
          label="Limit total uses for each winning customer"
          checked={value.usageLimit !== null}
          onInput={(e) => set("usageLimit", e.currentTarget.checked ? 1 : null)}
        />
        {value.usageLimit !== null && (
          <CustomTextfield
            id="coupon-usage-limit"
            label="Maximum total uses"
            labelStyle={NESTED_LABEL_STYLE}
            size="small"
            type="number"
            currentValue={value.usageLimit?.toString() ?? ""}
            onChange={(v) => set("usageLimit", v === "" ? 1 : Number(v))}
          />
        )}
      </s-stack>

      <s-stack rowGap="small-100">
        <Typography type="heading" size="sm" text="Active Dates" />
        <s-checkbox
          label="Set End Date"
          checked={value.setEndDate}
          onInput={(e) => {
            const checked = e.currentTarget.checked;
            onChange({
              ...value,
              setEndDate: checked,
              endsAt: checked ? value.endsAt : null,
            });
          }}
        />
        {value.setEndDate && (
          <s-stack direction="inline" gap="base">
            <div className="flex-1">
              <PopoverDateField
                id="coupon-end-date"
                label="End Date"
                value={value.endsAt ?? ""}
                onChange={(v) => set("endsAt", v)}
              />
            </div>
            <div className="flex-1">
              <CustomTimepicker
                id="coupon-end-time"
                label={`End Time (${formattedAbbr})`}
                value={value.endsAt ?? ""}
                onChange={(v) => set("endsAt", v)}
              />
            </div>
          </s-stack>
        )}
      </s-stack>
    </>
  );
};

export default CouponEligibilityFields;