import { CustomTextfield, RadioRevealGroup } from "app/components";
import { ICouponAutoGenerateConfig } from "app/definitions/types";
import { useFieldSetter } from "app/hooks/useFieldSetter";
import { NESTED_LABEL_STYLE } from "./couponFormStyles";
import CountryPicker from "./CountryPicker";

interface Props {
  value: ICouponAutoGenerateConfig;
  onChange: (value: ICouponAutoGenerateConfig) => void;
  error?: { field?: string; message: string };
}

const FreeShippingFields = ({ value, onChange,  error }: Props) => {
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
            <div id="coupon-countries">
              <CountryPicker
                countries={value.countries}
                onChange={(next) => set("countries", next)}
              />
              {error?.field === "countries" && (
                <s-text tone="critical">{error.message}</s-text>
              )}
            </div>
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
            id="coupon-maximumShippingPrice"
            labelStyle={NESTED_LABEL_STYLE}
            size="small"
            type="number"
            suffix="USD"
            min={0}
            currentValue={
              value.maximumShippingPrice
                ? value.maximumShippingPrice.toString()
                : ""
            }
            onChange={(v) => set("maximumShippingPrice", v === "" ? 0 : Number(v))}
            error={error?.field === "maximumShippingPrice" ? error.message : undefined}
          />
        )}
      </s-stack>
    </>
  );
};

export default FreeShippingFields;