import { useCallback, useEffect, useState } from "react";
import { SortableList } from "app/components";
import { capitalize } from "app/utils";
import { ItemProps } from "./SortableList";
import { Modal, TitleBar } from "@shopify/app-bridge-react";
import {
  BlockStack,
  Box,
  Text,
  TextField,
  ResourceList,
  ResourceItem,
  InlineStack,
  Thumbnail,
  Badge,
  Button,
  EmptyState,
} from "@shopify/polaris";
import { ToneValue } from "app/constants/enums";

type ConnectedItemsProps<T extends ItemProps> = {
  resourceName: {
    singular: string;
    plural: string;
  };
  connectedItems: T[];
  items: T[];
  action: {
    onRemove: (id: number) => void;
    onSave: (items: T[]) => void;
  };
  isSubmitting: boolean;
};

type ConnectedItemsState<T extends ItemProps> = {
  emptyPlaceholder: {
    items: React.ReactNode | undefined;
    connectedItems: React.ReactNode | undefined;
  };
  query: {
    items: string,
    connectedItems: string,
    placeholder: string;
  };
  modalVisibility: boolean;
  items: {
    selected: T[];
    filteredConnected: T[];
    filtered: T[];
  };
};

function ConnectedItems<T extends ItemProps>(props: ConnectedItemsProps<T>) {
  const [state, setState] = useState<ConnectedItemsState<ItemProps>>({
    emptyPlaceholder: {
      items: undefined,
      connectedItems: undefined,
    },
    query: {
      items: '',
      connectedItems: '',
      placeholder: `Search ${capitalize(props.resourceName.plural)}`,
    },
    modalVisibility: false,
    items: {
      selected: [],
      filteredConnected: [],
      filtered: [],
    },
  });

  const handleChange = useCallback(
    (value: unknown, fieldName: keyof ConnectedItemsState<ItemProps>) => {
      setState((prev) => ({
        ...prev,
        [fieldName]: value as any,
      }));
    },
    [],
  );

  useEffect(() => {
    if (state.modalVisibility) {
      setState((prev) => ({
        ...prev,
        items: {
          ...prev.items,
          selected: props.connectedItems,
        },
      }));
    }
  }, [props.connectedItems, state.modalVisibility]);

  useEffect(() => {
    if (props.connectedItems) {
      if (props.connectedItems.length === 0) {
        setState((prev) => ({
          ...prev,
          emptyPlaceholder: {
            ...prev.emptyPlaceholder,
            connectedItems: 
              <EmptyState
                heading={`No ${capitalize(props.resourceName.plural)} yet!`}
                image="https://cdn.shopify.com/s/files/1/2376/3301/products/emptystate-files.png"
              >
                <p>You need to first add products to the store to connect to.</p>
              </EmptyState>
          }
        }))
      }
      else {
        setState((prev) => ({
          ...prev,
          items: {
            ...prev.items,
            filteredConnected: props.connectedItems.filter((item) =>
              item.title.toLowerCase().includes(state.query.connectedItems.toLowerCase()),
            ),
          },
        }));
      }
    }
  }, [handleChange, props.connectedItems, state.query.connectedItems]);

  useEffect(() => {
    if (props.items) {
      if (props.items.length === 0) {
        setState((prev) => ({
          ...prev,
          emptyPlaceholder: {
            ...prev.emptyPlaceholder,
            items: 
              <EmptyState
                heading={`No ${capitalize(props.resourceName.plural)} yet!`}
                action={{
                  content: 'Browse',
                  onAction: () => handleChange(true, 'modalVisibility')
                }}
                image="https://cdn.shopify.com/s/files/1/2376/3301/products/emptystate-files.png"
              >
                <p>You can view the list of pages and connect.</p>
              </EmptyState>
          }
        }))
      }
      else {
        setState((prev) => ({
          ...prev,
          items: {
            ...prev.items,
            filtered: props.items.filter((item) =>
              item.title.toLowerCase().includes(state.query.items.toLowerCase()),
            ),
          },
        }));
      }
    }
  }, [handleChange, props.items, state.query.items]);

  return (
    <>
      <SortableList
        resourceName={props.resourceName}
        emptyState={state.emptyPlaceholder.connectedItems}
        content={{
          headerTitle: `Connected ${capitalize(props.resourceName.plural)}`,
        }}
        items={{
          value: state.items.filteredConnected,
          onChange: (items: ItemProps[]) =>
            setState((prev) => ({
              ...prev,
              items: {
                ...prev.items,
                filteredConnected: items as T[],
              },
            })),
        }}
        query={{
          value: state.query.connectedItems ?? "",
          onChange: (value: string) => 
            setState((prev) => ({
              ...prev,
              query: {
                ...prev.query,
                connectedItems: value
              }
            })),
          placeholder: state.query.placeholder,
        }}
        primaryAction={{
          label: "Browse",
          onAction: () => handleChange(true, "modalVisibility"),
        }}
        actions={{
          onRemove: (item: ItemProps) => props.action.onRemove(Number(item.id)),
        }}
      />
      <Modal
        open={state.modalVisibility}
        onHide={() => handleChange(false, "modalVisibility")}
      >
        <TitleBar
          title={`Connected ${capitalize(props.resourceName.plural)}`}
        />
        {state.emptyPlaceholder.items ?? 
          <div
            style={{
              height: "600px",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div style={{ flex: 1, overflowY: "auto" }}>
              <BlockStack gap="400">
                <Box
                  width="70%"
                  paddingInline={"400"}
                  paddingBlockStart={"400"}
                >
                  <TextField
                    label="Search"
                    labelHidden
                    placeholder={state.query.placeholder}
                    value={state.query.items}
                    onChange={(value: string) =>
                      setState((prev) => ({
                        ...prev,
                        query: { 
                          ...prev.query, 
                          items: value
                         },
                      }))
                    }
                    autoComplete="off"
                  />
                </Box>
                <ResourceList
                  selectable
                  resourceName={props.resourceName}
                  items={state.items.filtered}
                  renderItem={(item, _id, index) => {
                    const { id, url, title, status, disabled } = item;
                    return (
                      <ResourceItem
                        id={id.toString()}
                        onClick={() => {}}
                        disabled={disabled}
                        accessibilityLabel={`View details for ${title}`}
                      >
                        <InlineStack gap="500" blockAlign="center">
                          <Thumbnail
                            size="small"
                            alt={title}
                            source={
                              url ??
                              "https://static.thenounproject.com/png/1211233-200.png"
                            }
                          />
                          <Text variant="bodyMd" fontWeight="bold" as="h3">
                            {title}
                          </Text>
                          {status && <Badge tone={ToneValue.Info}>{capitalize(status)}</Badge>}
                        </InlineStack>
                      </ResourceItem>
                    );
                  }}
                  selectedItems={state.items.selected.map((item) => item.id.toString())}
                  onSelectionChange={(newSelectedItems) => {
                    if (newSelectedItems === "All") return null;
                    setState((prev) => ({
                      ...prev,
                      items: {
                        ...prev.items,
                        selected: props.items
                          .filter(
                            (item) =>
                              newSelectedItems.map(String).includes(String(item.id)) &&
                              !item.disabled,
                          )
                      }
                    }));
                  }}
                  resolveItemId={(item: T) => String(item.id)}
                />
              </BlockStack>
            </div>

            <Box paddingBlockEnd="400" paddingInline="400">
              <InlineStack align="end" gap="400">
                <Button
                  onClick={() => handleChange(false, 'modalVisibility')}
                >
                  Cancel
                </Button>
                <Button
                  loading={props.isSubmitting}
                  onClick={async () => {
                    props.action.onSave(state.items.selected as T[]);
                    handleChange(false, 'modalVisibility');
                  }}
                  variant="primary"
                >
                  Save
                </Button>
              </InlineStack>
            </Box>
          </div>
        }
      </Modal>
    </>
  );
}

export default ConnectedItems;
