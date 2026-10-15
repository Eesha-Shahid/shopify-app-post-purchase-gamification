import { useState } from "react";
import { Typography } from "app/components";

export interface IScopedResource {
  type: "COLLECTION" | "PRODUCT";
  id: string;
  title: string;
  image?: string | null;
  variantIds?: string[];
  variantTitles?: string[];
}

interface CreditScopeSelectorProps {
  scopedResources: IScopedResource[] | null | undefined;
  onChange: (resources: IScopedResource[] | null) => void;
}

const CreditScopeSelector = ({
  scopedResources,
  onChange,
}: CreditScopeSelectorProps) => {
  const resources = scopedResources ?? [];
  const collectionResources = resources.filter((r) => r.type === "COLLECTION");
  const productResources = resources.filter((r) => r.type === "PRODUCT");

  const [mode, setMode] = useState<"all" | "specific">(
    // Distinguish on the raw prop, not the defaulted `resources` — an
    // explicit [] (Specific chosen, nothing picked) must still reopen
    // as "specific", not fall back to "all".
    scopedResources != null ? "specific" : "all",
  );

  const handleModeChange = (e: { currentTarget: { values: string[] } }) => {
    const selected = e.currentTarget.values[0] as "all" | "specific";
    setMode(selected);
    if (selected === "all") {
      onChange(null);
    } else if (resources.length === 0) {
      // Mark "specific, nothing chosen yet" explicitly so it's saved as
      // [] rather than left as whatever null/undefined it was before —
      // that's what makes it mean "nothing counts" instead of "everything counts".
      onChange([]);
    }
  };

  const addCollections = async () => {
    if (typeof shopify === "undefined") return;
    const selected = await shopify.resourcePicker({
      type: "collection",
      multiple: true,
      selectionIds: collectionResources.map((r) => ({ id: r.id })),
    });
    if (!selected) return;

    const newEntries: IScopedResource[] = selected.map((item: any) => ({
      type: "COLLECTION",
      id: item.id,
      title: item.title,
      image: item.image?.originalSrc ?? null,
    }));
    onChange([...productResources, ...newEntries]);
  };

  const addProducts = async () => {
    if (typeof shopify === "undefined") return;
    const selected = await shopify.resourcePicker({
      type: "product",
      multiple: true,
      selectionIds: productResources.map((r) =>
        r.variantIds?.length
          ? { id: r.id, variants: r.variantIds.map((vid) => ({ id: vid })) }
          : { id: r.id },
      ),
    });
    if (!selected) return;

    const newEntries: IScopedResource[] = selected.map((item: any) => {
      const isPartialVariantSelection =
        item.variants.length < item.totalVariants;

      return {
        type: "PRODUCT",
        id: item.id,
        title: item.title,
        image: item.images?.[0]?.originalSrc ?? null,
        variantIds: isPartialVariantSelection
          ? item.variants.map((v: { id: string }) => v.id)
          : undefined,
        variantTitles: isPartialVariantSelection
          ? item.variants.map((v: { title: string }) => v.title)
          : undefined,
      };
    });
    onChange([...collectionResources, ...newEntries]);
  };

  const removeResource = (id: string) => {
    onChange(resources.filter((r) => r.id !== id));
  };

  const renderResourceList = (label: string, items: IScopedResource[]) => (
    <s-stack rowGap="small-100">
      <s-text color="subdued">{label}</s-text>
      <s-stack direction="block" gap="small-200">
        {items.map((resource) => (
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
                onClick={() => removeResource(resource.id)}
              />
            </s-stack>
          </s-box>
        ))}
      </s-stack>
    </s-stack>
  );

  return (
    <s-stack rowGap="large-100">
      <s-stack rowGap="small-100">
        <Typography
          type="heading"
          text="Which Purchases Count Toward Credit"
          size="sm"
        />
        <s-text tone="neutral">
          Choose whether every purchase earns credit, or only purchases from
          specific products and collections.
        </s-text>
      </s-stack>

      <s-choice-list
        labelAccessibilityVisibility="exclusive"
        label="Which purchases count toward credit"
        name="creditScope"
        values={[mode]}
        onChange={handleModeChange}
      >
        <s-choice value="all">All products</s-choice>
        <s-choice value="specific">Specific products or collections</s-choice>
      </s-choice-list>

      {mode === "specific" && (
        <s-box
          padding="base"
          // background="subdued"
          borderRadius="large"
          borderWidth="base"
          // borderColor="base"
        >
          <s-stack
            direction="inline"
            alignItems="center"
            justifyContent="space-between"
          >
            <s-stack direction="inline" alignItems="center" gap="small-200">
              <Typography type="heading" text="Selected items" size="sm" />
              {resources.length > 0 && <s-badge>{resources.length}</s-badge>}
            </s-stack>
            <s-button
              commandFor="credit-scope-browse-menu"
              icon="plus"
              variant="tertiary"
            >
              Add
            </s-button>
            <s-menu
              id="credit-scope-browse-menu"
              accessibilityLabel="Add products or collections"
            >
              <s-button onClick={addProducts}>Browse products</s-button>
              <s-button onClick={addCollections}>Browse collections</s-button>
            </s-menu>
          </s-stack>

          {resources.length === 0 ? (
            <s-text color="subdued">
              No products or collections added yet — nothing will count toward
              credit until you add some.
            </s-text>
          ) : (
            <s-stack rowGap="base">
              {productResources.length > 0 &&
                renderResourceList("Products", productResources)}
              {collectionResources.length > 0 &&
                renderResourceList("Collections", collectionResources)}
            </s-stack>
          )}
        </s-box>
      )}
    </s-stack>
  );
};

export default CreditScopeSelector;
