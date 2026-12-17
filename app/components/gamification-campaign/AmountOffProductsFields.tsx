import {
  Typography,
  CustomTextfield,
  RadioRevealGroup,
} from "app/components";
import { ICouponAutoGenerateConfig, IScopedResource } from "app/definitions/types";
import { useFieldSetter } from "app/hooks/useFieldSetter";
import { NESTED_LABEL_STYLE } from "./couponFormStyles";

interface Props {
  value: ICouponAutoGenerateConfig;
  onChange: (value: ICouponAutoGenerateConfig) => void;
}

interface ResourcePickerItem {
  id: string;
  title: string;
  images?: { originalSrc: string }[];
  image?: { originalSrc: string };
}

const AmountOffProductsFields = ({ value, onChange }: Props) => {
  const set = useFieldSetter(value, onChange);

  const pickAppliesTo = async () => {
    if (typeof shopify === "undefined") return;
    const type = value.appliesToType === "PRODUCTS" ? "product" : "collection";
    const selected = (await shopify.resourcePicker({
      type,
      multiple: true,
      selectionIds: value.appliesToResources.map((r) => ({ id: r.id })),
    })) as ResourcePickerItem[] | undefined;
    if (!selected) return;

    const resourceType = value.appliesToType === "PRODUCTS" ? "PRODUCT" : "COLLECTION";
    const resources: IScopedResource[] = selected.map((item) => ({
      type: resourceType,
      id: item.id,
      title: item.title,
      image:
        resourceType === "PRODUCT"
          ? (item.images?.[0]?.originalSrc ?? null)
          : (item.image?.originalSrc ?? null),
    }));
    set("appliesToResources", resources);
  };

  const removeResource = (id: string) =>
    set("appliesToResources", value.appliesToResources.filter((r) => r.id !== id));

  return (
    <>
      <RadioRevealGroup
        label="Discount Value"
        name="discountValueType"
        nested
        value={value.discountValueType}
        onChange={(v) => set("discountValueType", v)}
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
              onChange={(v) => set("discountValue", v === "" ? null : Number(v))}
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
              onChange={(v) => set("discountValue", v === "" ? null : Number(v))}
            />
          ),
        }}
      />

      <RadioRevealGroup
        label="Applies to"
        name="appliesToType"
        nested
        value={value.appliesToType}
        onChange={(v) => set("appliesToType", v)}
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
        <s-stack rowGap="small-100">
          <s-checkbox
            label="Only apply discount once per order"
            checked={value.appliesOncePerCustomer}
            onInput={(e) => set("appliesOncePerCustomer", e.currentTarget.checked)}
          />
          <s-text color="subdued">
            If not selected, the amount will be taken off each eligible item
            in the order.
          </s-text>
        </s-stack>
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
    <s-stack direction="inline" alignItems="center" justifyContent="space-between">
      <s-stack direction="inline" alignItems="center" gap="small-200">
        <Typography type="heading" text="Selected items" size="sm" style={NESTED_LABEL_STYLE} />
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
          <s-box key={resource.id} padding="small-300" background="subdued" borderRadius="base">
            <s-stack direction="inline" alignItems="center" justifyContent="space-between" gap="base">
              <s-stack direction="inline" alignItems="center" gap="small-200">
                <s-thumbnail src={resource.image ?? undefined} alt={resource.title} size="small" />
                <s-text>{resource.title}</s-text>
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