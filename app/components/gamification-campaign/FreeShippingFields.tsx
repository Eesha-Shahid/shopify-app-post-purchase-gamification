import { CustomTextfield, RadioRevealGroup } from "app/components";
import { ICouponAutoGenerateConfig } from "app/definitions/types";
import { useFieldSetter } from "app/hooks/useFieldSetter";
import { NESTED_LABEL_STYLE } from "./couponFormStyles";
import CountryPicker from "./CountryPicker";

interface Props {
  value: ICouponAutoGenerateConfig;
  onChange: (value: ICouponAutoGenerateConfig) => void;
}

const FreeShippingFields = ({ value, onChange }: Props) => {
  const set = useFieldSetter(value, onChange);

  return (
    <>
      <RadioRevealGroup
        label="Countries"
        name="countriesType"
        nested
        value={value.countriesType}
        onChange={(v) => set("countriesType", v)}
        options={[
          { value: "ALL", label: "All countries" },
          { value: "SELECTED", label: "Selected countries" },
        ]}
        reveal={{
          SELECTED: (
            <CountryPicker
              countries={value.countries}
              onChange={(next) => set("countries", next)}
            />
          ),
        }}
      />

      <s-stack rowGap="small-100">
        <s-checkbox
          label="Exclude shipping rates over a certain amount"
          checked={value.maximumShippingPrice !== null}
          onInput={(e) =>
            set("maximumShippingPrice", e.currentTarget.checked ? 0 : null)
          }
        />
        {value.maximumShippingPrice !== null && (
          <CustomTextfield
            id="coupon-max-shipping-price"
            labelStyle={NESTED_LABEL_STYLE}
            size="small"
            type="number"
            suffix="USD"
            currentValue={value.maximumShippingPrice?.toString() ?? ""}
            onChange={(v) => set("maximumShippingPrice", v === "" ? 0 : Number(v))}
          />
        )}
      </s-stack>
    </>
  );
};

export default FreeShippingFields;