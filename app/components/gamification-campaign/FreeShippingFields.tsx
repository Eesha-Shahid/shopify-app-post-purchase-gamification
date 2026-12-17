import { Typography, CustomTextfield, RadioRevealGroup } from "app/components";
import { ICouponAutoGenerateConfig } from "app/definitions/types";
import { useFieldSetter } from "app/hooks/useFieldSetter";
import { useShopCountries } from "app/hooks/useShopCountries";
import { NESTED_LABEL_STYLE } from "./couponFormStyles";

interface Props {
  value: ICouponAutoGenerateConfig;
  onChange: (value: ICouponAutoGenerateConfig) => void;
}

const FreeShippingFields = ({ value, onChange }: Props) => {
  const set = useFieldSetter(value, onChange);
  const countryOptions = useShopCountries();

  const toggleCountry = (code: string, name: string) => {
    const exists = value.countries.some((c) => c.code === code);
    set(
      "countries",
      exists
        ? value.countries.filter((c) => c.code !== code)
        : [...value.countries, { code, name }],
    );
  };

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
            <s-box padding="base" borderRadius="large" borderWidth="base">
              <Typography
                type="heading"
                text="Shipping countries and regions"
                size="sm"
                style={NESTED_LABEL_STYLE}
              />
              <s-stack rowGap="small-200">
                {countryOptions.map((country) => (
                  <s-checkbox
                    key={country.code}
                    label={country.name}
                    checked={value.countries.some((c) => c.code === country.code)}
                    onInput={() => toggleCountry(country.code, country.name)}
                  />
                ))}
              </s-stack>
            </s-box>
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