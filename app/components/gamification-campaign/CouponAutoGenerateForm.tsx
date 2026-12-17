import { CustomTabs } from "app/components";
import AmountOffProductsFields from "./AmountOffProductsFields";
import FreeShippingFields from "./FreeShippingFields";
import CouponEligibilityFields from "./CouponEligibilityFields";
import { ICouponAutoGenerateConfig } from "app/definitions/types";
import { useFieldSetter } from "app/hooks/useFieldSetter";

interface Props {
  value: ICouponAutoGenerateConfig;
  onChange: (value: ICouponAutoGenerateConfig) => void;
  hasSubscriptions: boolean;
}

const CouponAutoGenerateForm = ({ value, onChange, hasSubscriptions }: Props) => {
  const set = useFieldSetter(value, onChange);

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
        onChange={(v) =>
          set("settingsType", v as ICouponAutoGenerateConfig["settingsType"])
        }
      />

      {value.settingsType === "AMOUNT_OFF_PRODUCTS" ? (
        <AmountOffProductsFields value={value} onChange={onChange} />
      ) : (
        <FreeShippingFields value={value} onChange={onChange} />
      )}

      <CouponEligibilityFields
        value={value}
        onChange={onChange}
        hasSubscriptions={hasSubscriptions}
      />
    </s-stack>
  );
};

export default CouponAutoGenerateForm;