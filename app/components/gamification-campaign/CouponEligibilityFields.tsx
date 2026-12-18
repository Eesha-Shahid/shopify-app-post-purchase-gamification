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
import { fromUTCToZoned, toUTCDateTime } from "app/utils/date";
import { createDefaultCouponAutoGenerateConfig } from "app/constants";

interface Props {
  value: ICouponAutoGenerateConfig;
  onChange: (value: ICouponAutoGenerateConfig) => void;
  hasSubscriptions: boolean;
  error?: { field?: string; message: string };
}

const CouponEligibilityFields = ({ value, onChange, hasSubscriptions, error }: Props) => {
  const set = useFieldSetter(value, onChange);
  const defaults = createDefaultCouponAutoGenerateConfig();
  const { ianaTimezone } = useRouteLoaderData("routes/app") as IRootData;
  const zone = DateTime.now().setZone(ianaTimezone);
  const formattedAbbr = `GMT${zone.toFormat("ZZ")} ${ianaTimezone.split("/").pop()?.replace("_", " ") ?? ""}`;

  const DEFAULT_END_TIME = "11:59 PM";
  const endZoned = fromUTCToZoned(value.endsAt, ianaTimezone);
  const endDate = endZoned?.date ?? "";
  const endTime = endZoned?.time ?? DEFAULT_END_TIME;

  const setEnd = (date: string, time: string) => {
    if (!date) return; // ignore a cleared date so we never hold a half-filled value
    set("endsAt", toUTCDateTime(date, time, ianaTimezone));
  };

  return (
    <>
      {hasSubscriptions && (
        <RadioRevealGroup
          label="Purchase Type"
          name="purchaseType"
          value={value.purchaseType}
          onChange={(v) =>
            onChange({
              ...value,
              purchaseType: v,
              recurringPayments: defaults.recurringPayments,
              recurringCycleLimit: defaults.recurringCycleLimit,
            })
          }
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
            onChange={(v) =>
              onChange({
                ...value,
                recurringPayments: v,
                recurringCycleLimit: v === "SET_NUMBER" ? 2 : null,
              })
            }
            options={[
              { value: "FIRST_PAYMENT_ONLY", label: "Apply to first payment only" },
              { value: "ALL_PAYMENTS", label: "Apply to all payments" },
              { value: "SET_NUMBER", label: "A set number of payments" },
            ]}
            reveal={{
              SET_NUMBER: (
                <>
                  <CustomTextfield
                    id="coupon-recurringCycleLimit"
                    label="Number of payments"
                    labelStyle={NESTED_LABEL_STYLE}
                    size="small"
                    type="number"
                    currentValue={value.recurringCycleLimit?.toString() ?? ""}
                    min={2}
                    onChange={(v) => set("recurringCycleLimit", v === "" ? null : Number(v))}
                    error={error?.field === "recurringCycleLimit" ? error.message : undefined}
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
                prefix="$"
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
            id="coupon-usageLimit"
            label="Maximum total uses"
            labelStyle={NESTED_LABEL_STYLE}
            size="small"
            type="number"
            min={1}
            currentValue={value.usageLimit?.toString() ?? ""}
            onChange={(v) => set("usageLimit", v === "" ? 0 : Number(v))}
            error={error?.field === "usageLimit" ? error.message : undefined}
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
              // default to tomorrow 11:59 PM (shop time) so date and time always exist together
              endsAt: checked
                ? (value.endsAt ??
                  toUTCDateTime(
                    zone.plus({ days: 1 }).toFormat("yyyy-MM-dd"),
                    DEFAULT_END_TIME,
                    ianaTimezone,
                  ))
                : null,
            });
          }}
        />
        {value.setEndDate && (
          <s-stack direction="inline" gap="base">
            <div className="flex-1">
              <PopoverDateField
                id="coupon-end-date"
                label="End Date"
                value={endDate}
                onChange={(d) => setEnd(d, endTime)}
              />
            </div>
            <div className="flex-1">
              <CustomTimepicker
                id="coupon-end-time"
                label={`End Time (${formattedAbbr})`}
                value={endTime}
                onChange={(t) => setEnd(endDate, t)}
              />
            </div>
          </s-stack>
        )}
      </s-stack>
    </>
  );
};

export default CouponEligibilityFields;