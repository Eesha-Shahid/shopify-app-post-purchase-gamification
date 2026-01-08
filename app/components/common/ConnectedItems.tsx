import { useCallback, useEffect, useState } from "react";
import { capitalize } from "app/utils";
import { CustomEmptyState, CustomInlineError, CustomTextfield } from "..";
import { ConnectedItemsProps, ConnectedItemsState, ItemProps } from "./types";

function ConnectedItems<T extends ItemProps>(props: ConnectedItemsProps<T>) {
  const [state, setState] = useState<ConnectedItemsState<ItemProps>>({
    emptyPlaceholder: {
      items: undefined,
      connectedItems: undefined,
    },
    query: {
      items: "",
      connectedItems: "",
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
      if (props.connectedItems.length === 0 && props.showEmptyPlaceholder) {
        setState((prev) => ({
          ...prev,
          emptyPlaceholder: {
            ...prev.emptyPlaceholder,
            connectedItems: (
              <CustomEmptyState
                keyword={capitalize(props.resourceName.plural)}
              />
            ),
          },
        }));
      } else {
        setState((prev) => ({
          ...prev,
          items: {
            ...prev.items,
            filteredConnected: props.connectedItems.filter((item) =>
              item.title
                .toLowerCase()
                .includes(state.query.connectedItems.toLowerCase()),
            ),
          },
        }));
      }
    }
  }, [props.connectedItems, state.query.connectedItems]);

  useEffect(() => {
    if (props.items) {
      if (props.items.length === 0) {
        setState((prev) => ({
          ...prev,
          emptyPlaceholder: {
            ...prev.emptyPlaceholder,
            items: (
              <CustomEmptyState
                keyword={capitalize(props.resourceName.plural)}
              />
            ),
          },
        }));
      } else {
        setState((prev) => ({
          ...prev,
          items: {
            ...prev.items,
            filtered: props.items.filter((item) =>
              item.title
                .toLowerCase()
                .includes(state.query.items.toLowerCase()),
            ),
          },
        }));
      }
    }
  }, [props.items, state.query.items]);

  return (
    <s-stack rowGap="small">
      <s-section padding="none">
        <s-stack gap="small-200">
          <s-grid
            alignItems="center"
            paddingInline="base"
            paddingBlockStart="base"
          >
            <s-grid
              gridTemplateColumns="1fr auto"
              gap="small-200"
              alignItems="center"
            >
              <CustomTextfield
                icon="search"
                placeholder={state.query.placeholder}
                currentValue={state.query.connectedItems}
                onChange={(value: string) =>
                  setState((prev) => ({
                    ...prev,
                    query: {
                      ...prev.query,
                      connectedItems: value,
                    },
                  }))
                }
              />
              <s-button
                variant="secondary"
                commandFor="connect-modal"
                onClick={() => handleChange(true, "modalVisibility")}
              >
                Browse
              </s-button>
            </s-grid>
          </s-grid>
          <s-stack>
            {props.connectedItems.map((item, index) => (
              <s-clickable
                key={index}
                borderStyle="solid none none none"
                border="base"
                paddingInline="base"
                paddingBlock="small"
              >
                <s-grid
                  gridTemplateColumns="1fr auto"
                  gap="base"
                  alignItems="center"
                >
                  <s-stack direction="inline" gap="small" alignItems="center">
                    <s-text>{index + 1}.</s-text>
                    <s-thumbnail
                      alt={`Thumbnail for ${item.title}`}
                      src={item.url ?? undefined}
                    ></s-thumbnail>
                    <s-heading>{item.title}</s-heading>
                  </s-stack>
                  <s-button
                    icon="x"
                    variant="tertiary"
                    accessibilityLabel={`Actions for ${item.title}`}
                    onClick={() => props.action.onRemove(Number(item.id))}
                  />
                </s-grid>
              </s-clickable>
            ))}
          </s-stack>
        </s-stack>
      </s-section>
      <CustomInlineError error={props.error}/>
      <s-modal
        id="connect-modal"
        heading={`Connect ${capitalize(props.resourceName.plural)}`}
      >
        <s-section padding="none">
          <s-stack gap="small-200">
            <CustomTextfield
              icon="search"
              placeholder={state.query.placeholder}
              currentValue={state.query.items}
              onChange={(value: string) =>
                setState((prev) => ({
                  ...prev,
                  query: {
                    ...prev.query,
                    items: value,
                  },
                }))
              }
            />
            {state.emptyPlaceholder.items ?? (
              <s-stack>
                {props.items.map((item, index) => (
                  <s-clickable
                    key={index}
                    borderStyle="solid none none none"
                    border="base"
                    paddingInline="base"
                    paddingBlock="small"
                    onClick={() => {
                      const checked = state.items.selected.find(
                          (selectedItem) => selectedItem.id === item.id,
                        ) !== undefined
                      setState((prev) => {
                        const selected = prev.items.selected ?? [];
                        return {
                          ...prev,
                          items: {
                            ...prev.items,
                            selected: !checked
                              ? [...selected, item]
                              : selected.filter((i) => i.id !== item.id),
                          },
                        };
                      });
                    }}
                  >
                    <s-grid
                      gridTemplateColumns="1fr auto"
                      gap="base"
                      alignItems="center"
                    >
                      <s-stack
                        direction="inline"
                        gap="small"
                        alignItems="center"
                      >
                        <s-checkbox
                          checked={
                            state.items.selected.find(
                              (selectedItem) => selectedItem.id === item.id,
                            ) !== undefined
                          }
                          onInput={(e) => {
                            e.stopPropagation(); // prevent bubbling to s-clickable

                            const checked = e.currentTarget.checked;
                            setState((prev) => {
                              const selected = prev.items.selected ?? [];
                              const isAlreadySelected = selected.some((i) => i.id === item.id);

                              if (checked && !isAlreadySelected) {
                                // only add if not already selected
                                return {
                                  ...prev,
                                  items: {
                                    ...prev.items,
                                    selected: [...selected, item],
                                  },
                                };
                              }

                              if (!checked && isAlreadySelected) {
                                // remove if unchecked
                                return {
                                  ...prev,
                                  items: {
                                    ...prev.items,
                                    selected: selected.filter((i) => i.id !== item.id),
                                  },
                                };
                              }

                              // no change needed
                              return prev;
                            });
                          }}
                        />
                        <s-thumbnail
                          alt={`Thumbnail for ${item.title}`}
                          src={item.url ?? undefined}
                        ></s-thumbnail>
                        <s-heading>{item.title}</s-heading>
                      </s-stack>
                    </s-grid>
                  </s-clickable>
                ))}
              </s-stack>
            )}
          </s-stack>
        </s-section>

        <s-button
          slot="secondary-actions"
          commandFor="connect-modal"
          command="--hide"
          onClick={() => handleChange(false, "modalVisibility")}
        >
          Close
        </s-button>
        <s-button
          slot="primary-action"
          variant="primary"
          commandFor="connect-modal"
          command="--hide"
          onClick={() => {
            handleChange(false, "modalVisibility");
            props.action.onSave(state.items.selected as T[]);
          }}
        >
          Save
        </s-button>
      </s-modal>
    </s-stack>
  );
}

export default ConnectedItems;
