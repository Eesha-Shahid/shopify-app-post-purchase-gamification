import { SectionLayout } from "app/components";

export interface IScopedResource {
  type: "COLLECTION" | "PRODUCT";
  id: string;
  title: string;
}

interface CreditScopeSelectorProps {
  scopedResources: IScopedResource[] | null | undefined;
  onChange: (resources: IScopedResource[]) => void;
}

const CreditScopeSelector = ({
  scopedResources,
  onChange,
}: CreditScopeSelectorProps) => {
  const resources = scopedResources ?? [];

  const addCollections = async () => {
    if (typeof shopify === "undefined") return;
    const selected = await shopify.resourcePicker({
      type: "collection",
      multiple: true,
      selectionIds: resources
        .filter((r) => r.type === "COLLECTION")
        .map((r) => ({ id: r.id })),
    });
    if (!selected) return;

    const newEntries: IScopedResource[] = selected.map((item) => ({
      type: "COLLECTION",
      id: item.id,
      title: item.title,
    }));
    const existingNonCollection = resources.filter((r) => r.type !== "COLLECTION");
    onChange([...existingNonCollection, ...newEntries]);
  };

  const addProducts = async () => {
    if (typeof shopify === "undefined") return;
    const selected = await shopify.resourcePicker({
      type: "product",
      multiple: true,
      selectionIds: resources
        .filter((r) => r.type === "PRODUCT")
        .map((r) => ({ id: r.id })),
    });
    if (!selected) return;

    const newEntries: IScopedResource[] = selected.map((item) => ({
      type: "PRODUCT",
      id: item.id,
      title: item.title,
    }));
    const existingNonProduct = resources.filter((r) => r.type !== "PRODUCT");
    onChange([...existingNonProduct, ...newEntries]);
  };

  const removeResource = (id: string) => {
    onChange(resources.filter((r) => r.id !== id));
  };

  return (
    <SectionLayout title="Credit Scope">
      <s-stack rowGap="small-300">
        <s-text tone="neutral">
          Only orders containing the products or collections selected below
          will count toward game credit. Leave empty and no orders will earn
          credit.
        </s-text>
        <s-stack direction="inline" gap="small-200">
          <s-button onClick={addCollections}>Add collections</s-button>
          <s-button onClick={addProducts}>Add products</s-button>
        </s-stack>
        {resources.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {resources.map((resource) => (
              <s-box
                key={resource.id}
                padding="small-100"
                background="subdued"
                borderRadius="small"
              >
                <s-stack direction="inline" gap="small-100" alignItems="center">
                  <s-text>{resource.title}</s-text>
                  <s-button
                    variant="tertiary"
                    icon="x"
                    accessibilityLabel={`Remove ${resource.title}`}
                    onClick={() => removeResource(resource.id)}
                  />
                </s-stack>
              </s-box>
            ))}
          </div>
        )}
      </s-stack>
    </SectionLayout>
  );
};

export default CreditScopeSelector;