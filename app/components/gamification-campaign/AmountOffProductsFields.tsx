import { Typography, CustomTextfield, RadioRevealGroup } from "app/components";
import {
  ICouponAutoGenerateConfig,
  IScopedResource,
} from "app/definitions/types";
import { useFieldSetter } from "app/hooks/useFieldSetter";
import { NESTED_LABEL_STYLE } from "./couponFormStyles";
import { createDefaultCouponAutoGenerateConfig } from "app/constants";

interface Props {
  value: ICouponAutoGenerateConfig;
  onChange: (value: ICouponAutoGenerateConfig) => void;
}

interface ResourcePickerItem {
  id: string;
  title: string;
  images?: { originalSrc: string }[];
  image?: { originalSrc: string };
  variants?: { id: string; title: string }[];
  totalVariants?: number;
}

const AmountOffProductsFields = ({ value, onChange }: Props) => {
  const set = useFieldSetter(value, onChange);

  const fixedAmountLabel = value.discountValue
    ? `$${value.discountValue.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
    : "amount";

  const pickAppliesTo = async () => {
    if (typeof shopify === "undefined") return;
    const isProducts = value.appliesToType === "PRODUCTS";

    const selected = (await shopify.resourcePicker({
      type: isProducts ? "product" : "collection",
      multiple: true,
      // re-open the picker with the same variants ticked
      selectionIds: value.appliesToResources.map((r) =>
        isProducts && r.variantIds?.length
          ? { id: r.id, variants: r.variantIds.map((vid) => ({ id: vid })) }
          : { id: r.id },
      ),
    })) as ResourcePickerItem[] | undefined;
    if (!selected) return;

    const resources = selected.map((item): IScopedResource => {
      if (!isProducts) {
        return {
          type: "COLLECTION",
          id: item.id,
          title: item.title,
          image: item.image?.originalSrc ?? null,
        };
      }
      // only keep variants when the merchant picked some, not all, of them
      const isPartial =
        (item.variants?.length ?? 0) < (item.totalVariants ?? 0);
      return {
        type: "PRODUCT",
        id: item.id,
        title: item.title,
        image: item.images?.[0]?.originalSrc ?? null,
        variantIds: isPartial ? item.variants?.map((v) => v.id) : undefined,
        variantTitles: isPartial
          ? item.variants?.map((v) => v.title)
          : undefined,
      };
    });
    set("appliesToResources", resources);
  };

  const removeResource = (id: string) =>
    set(
      "appliesToResources",
      value.appliesToResources.filter((r) => r.id !== id),
    );

  return (
    <>
      <RadioRevealGroup
        label="Discount Value"
        name="discountValueType"
        nested
        value={value.discountValueType}
        onChange={(v) =>
          onChange({
            ...createDefaultCouponAutoGenerateConfig(),
            settingsType: value.settingsType,
            discountValueType: v,
          })
        }
        options={[
          { value: "PERCENTAGE", label: "Percentage" },
          { value: "FIXED_AMOUNT", label: "Fixed amount" },
        ]}
        reveal={{
          PERCENTAGE: (
            <CustomTextfield
              id="coupon-discount-value"
              label="Percentage"
              labelStyle={NESTED_LABEL_STYLE}
              size="small"
              type="number"
              suffix="%"
              currentValue={value.discountValue?.toString() ?? ""}
              onChange={(v) =>
                set("discountValue", v === "" ? null : Number(v))
              }
            />
          ),
          FIXED_AMOUNT: (
            <CustomTextfield
              id="coupon-discount-value"
              label="Fixed amount"
              labelStyle={NESTED_LABEL_STYLE}
              size="small"
              type="number"
              suffix="USD"
              currentValue={value.discountValue?.toString() ?? ""}
              onChange={(v) =>
                set("discountValue", v === "" ? null : Number(v))
              }
            />
          ),
        }}
      />

      <RadioRevealGroup
        label="Applies to"
        name="appliesToType"
        nested
        value={value.appliesToType}
        onChange={(v) =>
          onChange({ ...value, appliesToType: v, appliesToResources: [] })
        }
        options={[
          { value: "PRODUCTS", label: "Specific products" },
          { value: "COLLECTIONS", label: "Specific collections" },
        ]}
        reveal={{
          PRODUCTS: (
            <SelectedItemsPicker
              resources={value.appliesToResources}
              onAdd={pickAppliesTo}
              onRemove={removeResource}
              emptyLabel="products"
            />
          ),
          COLLECTIONS: (
            <SelectedItemsPicker
              resources={value.appliesToResources}
              onAdd={pickAppliesTo}
              onRemove={removeResource}
              emptyLabel="collections"
            />
          ),
        }}
      />

      {value.discountValueType === "FIXED_AMOUNT" && (
        <s-checkbox
          label="Only apply discount once per order"
          details={`If not selected, the ${fixedAmountLabel} will be taken off each eligible item in the order.`}
          checked={value.appliesOncePerCustomer}
          onInput={(e) =>
            set("appliesOncePerCustomer", e.currentTarget.checked)
          }
        />
      )}
    </>
  );
};

const SelectedItemsPicker = ({
  resources,
  onAdd,
  onRemove,
  emptyLabel,
}: {
  resources: IScopedResource[];
  onAdd: () => void;
  onRemove: (id: string) => void;
  emptyLabel: string;
}) => (
  <s-box padding="base" borderRadius="large" borderWidth="base">
    <s-stack
      direction="inline"
      alignItems="center"
      justifyContent="space-between"
    >
      <s-stack direction="inline" alignItems="center" gap="small-200">
        <Typography
          type="heading"
          text="Selected items"
          size="sm"
          style={NESTED_LABEL_STYLE}
        />
        {resources.length > 0 && <s-badge>{resources.length}</s-badge>}
      </s-stack>
      <s-button icon="plus" variant="tertiary" onClick={onAdd}>
        Add
      </s-button>
    </s-stack>

    {resources.length === 0 ? (
      <s-text color="subdued">No {emptyLabel} added yet.</s-text>
    ) : (
      <s-stack rowGap="small-200">
        {resources.map((resource) => (
          <s-box
            key={resource.id}
            padding="small-300"
            background="subdued"
            borderRadius="base"
          >
            <s-stack
              direction="inline"
              alignItems="center"
              justifyContent="space-between"
              gap="base"
            >
              <s-stack direction="inline" alignItems="center" gap="small-200">
                <s-thumbnail
                  src={resource.image ?? undefined}
                  alt={resource.title}
                  size="small"
                />
                <s-stack direction="block" gap="none">
                  <s-text>{resource.title}</s-text>
                  {resource.variantTitles && (
                    <s-text color="subdued">
                      {resource.variantTitles.join(", ")}
                    </s-text>
                  )}
                </s-stack>
              </s-stack>
              <s-button
                variant="tertiary"
                icon="x"
                accessibilityLabel={`Remove ${resource.title}`}
                onClick={() => onRemove(resource.id)}
              />
            </s-stack>
          </s-box>
        ))}
      </s-stack>
    )}
  </s-box>
);

export default AmountOffProductsFields;
