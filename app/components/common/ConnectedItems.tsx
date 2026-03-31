/* eslint-disable jsx-a11y/no-static-element-interactions */
import { useCallback, useEffect, useRef, useState } from "react";
import { capitalize } from "app/utils";
import { CustomEmptyState, CustomTextfield } from "..";
import { ConnectedItemsProps, ConnectedItemsState, ItemProps } from "./types";

interface ModalElement extends HTMLElement {
  showOverlay?: () => void;
  hideOverlay?: () => void;
}

function ConnectedItems<T extends ItemProps>(props: ConnectedItemsProps<T>) {
  const modalRef = useRef<ModalElement | null>(null);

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
    items: {
      selected: [],
      filteredConnected: [],
      filtered: [],
    },
  });
  
  useEffect(() => {
    modalRef.current = document.getElementById("connect-modal") as ModalElement;
  }, []);

  const openModal = useCallback(() => {
    modalRef.current?.showOverlay?.();
  }, []);

  const closeModal = useCallback(() => {
    modalRef.current?.hideOverlay?.();
  }, []);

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
    <s-stack rowGap="base">
      <s-stack gap="small-200">
        <s-grid alignItems="center">
          <s-grid
            gridTemplateColumns="1fr auto"
            gap="small-200"
            alignItems="center"
          >
            {/* Wrapper: handle click/tap without giving focus to the input */}
            <div
              onMouseDown={(e) => {
                if (e.button !== 0) return; // only left-click
                e.preventDefault(); // prevent input focus

                openModal();
              }}
            >
              <CustomTextfield
                id={props.id}
                icon="search"
                onFocus={() => {
                  // Keyboard Tab focus should open the modal
                  openModal();
                }}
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
            </div>

            <s-button variant="secondary" onClick={openModal}>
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
                  />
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

      {/* <CustomInlineError error={props.error} /> */}

      <s-modal
        id="connect-modal"
        heading={`Connect ${capitalize(props.resourceName.plural)}`}
        onShow={() => {
          setState((prev) => ({
            ...prev,
            items: {
              ...prev.items,
              selected: props.connectedItems,
            },
          }));
        }}
      >
        <s-stack gap="small-200">
          <CustomTextfield
            icon="search"
            placeholder={state.query.placeholder}
            currentValue={state.query.items}
            onInput={(value: string) =>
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
              {state.items.filtered.map((item, index) => (
                <s-clickable
                  key={index}
                  borderStyle="solid none none none"
                  border="base"
                  paddingInline="base"
                  paddingBlock="small"
                  onClick={() => {
                    const checked =
                      state.items.selected.find(
                        (selectedItem) => selectedItem.id === item.id,
                      ) !== undefined;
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
                    <s-stack direction="inline" gap="small" alignItems="center">
                      <s-checkbox
                        checked={
                          state.items.selected.find(
                            (selectedItem) => selectedItem.id === item.id,
                          ) !== undefined
                        }
                        onInput={(e) => {
                          e.stopPropagation();

                          const checked = e.currentTarget.checked;
                          setState((prev) => {
                            const selected = prev.items.selected ?? [];
                            const isAlreadySelected = selected.some(
                              (i) => i.id === item.id,
                            );

                            if (checked && !isAlreadySelected) {
                              return {
                                ...prev,
                                items: {
                                  ...prev.items,
                                  selected: [...selected, item],
                                },
                              };
                            }

                            if (!checked && isAlreadySelected) {
                              return {
                                ...prev,
                                items: {
                                  ...prev.items,
                                  selected: selected.filter(
                                    (i) => i.id !== item.id,
                                  ),
                                },
                              };
                            }

                            return prev;
                          });
                        }}
                      />
                      <s-thumbnail
                        alt={`Thumbnail for ${item.title}`}
                        src={item.url ?? undefined}
                      />
                      <s-heading>{item.title}</s-heading>
                    </s-stack>
                  </s-grid>
                </s-clickable>
              ))}
            </s-stack>
          )}
        </s-stack>

        <s-button slot="secondary-actions" onClick={closeModal}>
          Close
        </s-button>
        <s-button
          slot="primary-action"
          variant="primary"
          onClick={() => {
            props.action.onSave(state.items.selected as T[]);
            closeModal();
          }}
        >
          Save
        </s-button>
      </s-modal>
    </s-stack>
  );
}

export default ConnectedItems;
