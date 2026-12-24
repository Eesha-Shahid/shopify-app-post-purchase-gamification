import { CustomTabs } from "app/components";
import AmountOffProductsFields from "./AmountOffProductsFields";
import FreeShippingFields from "./FreeShippingFields";
import CouponEligibilityFields from "./CouponEligibilityFields";
import { ICouponAutoGenerateConfig } from "app/definitions/types";
import { createDefaultCouponAutoGenerateConfig } from "app/constants";

interface Props {
  value: ICouponAutoGenerateConfig;
  onChange: (value: ICouponAutoGenerateConfig) => void;
  hasSubscriptions: boolean;
  error?: { field?: string; message: string };
}

const CouponAutoGenerateForm = ({ value, onChange, hasSubscriptions, error }: Props) => {
  return (
    <s-stack rowGap="large-100">
      <s-text color="subdued">
        *ShopXR will generate the unique coupon code per customer when they
        win the game.
      </s-text>

      <CustomTabs
        label="Coupon Settings"
        options={[
          { label: "Amount off products", value: "AMOUNT_OFF_PRODUCTS" },
          { label: "Free shipping", value: "FREE_SHIPPING" },
        ]}
        currentValue={value.settingsType}
        onChange={(v) => {
          const settingsType = v as ICouponAutoGenerateConfig["settingsType"];
          if (settingsType === value.settingsType) return; // clicking the active tab shouldn't wipe anything
          onChange({ ...createDefaultCouponAutoGenerateConfig(), settingsType });
        }}
      />

      {value.settingsType === "AMOUNT_OFF_PRODUCTS" ? (
        <AmountOffProductsFields value={value} onChange={onChange} error={error} />
      ) : (
        <FreeShippingFields value={value} onChange={onChange} error={error} />
      )}

      <CouponEligibilityFields
        value={value}
        onChange={onChange}
        hasSubscriptions={hasSubscriptions}
        error={error}
      />
    </s-stack>
  );
};

export default CouponAutoGenerateForm;