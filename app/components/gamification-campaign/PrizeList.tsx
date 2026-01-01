import { useCallback, useEffect, useState } from "react";
import {
  PRIZE_VALUES,
  PRIZE_LABELS,
  WINNING_PROBABILITY_LABELS,
  WINNING_PROBABILITY_VALUES,
} from "app/constants";
import {
  AcceptedFileType,
  ButtonVariant,
  PrizeType,
  ToneValue,
  WinningProbabilityMode,
} from "app/constants/enums";
import { CustomTextfield } from "..";
import {
  ICouponPrize,
  IFreeProductPrize,
  IPrize,
  IProduct,
} from "app/definitions/types";
import { capitalize, getFileUrl } from "app/utils";
import { useLocation, useRouteLoaderData } from "react-router";
import { ConnectedItems } from "../common";
import CustomDropZone from "../common/CustomDropzone";
import { PrizeListProps } from "./types";

const PrizeList = (props: PrizeListProps) => {
  const location = useLocation();
  const routeId = location.pathname.includes(
    "/app/create-gamification-campaign",
  )
    ? "routes/app.create-gamification-campaign"
    : "routes/app.gamification-campaign.$id";

  const { products } = useRouteLoaderData(routeId) as { products: IProduct[] };

  const [state, setState] = useState<{
    activeId: number | null;
    deleteId: number | null;
  }>({
    activeId:
      props.prizes && props.prizes.length > 0 ? props.prizes[0].id : null,
    deleteId: null,
  });

  enum PrizeKey {
    Name = "name",
    DiscountCode = "discountCode",
    Products = "products",
    WinningProbability = "winningProbability",
  }

  const handleChange = useCallback((value: unknown, fieldName: string) => {
    setState((prev) => ({ ...prev, [fieldName]: value }));
  }, []);

  useEffect(() => {
    console.log({ error: props.error });
    if (props.error && props.prizes.length > 0) {
      if (props.error.index < 0) {
        handleChange(null, "activeId");
      } else {
        const item = props.prizes[props.error.index];
        handleChange(item.id, "activeId");
      }
    }
  }, [props.error]);

  const renderPrizeType = (item: IPrize) => (
    <s-stack rowGap="small">
      <s-text>Prize Type</s-text>
      <s-stack direction="inline" columnGap="large">
        {[1, 2, 3, 4].map((type) => (
          <button
            key={type}
            className={`prize ${item.type === type ? "active" : ""}`}
            onClick={() =>
              props.setPrizes((prev) =>
                prev.map((p) => (p.id === item.id ? { ...p, type } : p)),
              )
            }
          >
            {["Coupon", "Free Product", "Custom Prize", "No Prize"][type - 1]}
          </button>
        ))}
      </s-stack>
      <style>
        {`
        .prize {
          border: none;
          background: transparent;
          padding: 10px 40px;
          border-radius: 1.5rem;
        }

        .prize:hover {
          cursor: pointer;
          background: #EBEBEB;
        }

        .prize.active {
          background: #EBEBEB;
        }
      `}
      </style>
      {item.type === 1 ? (
        <CustomTextfield
          required
          size="small"
          error={
            props.error &&
            props.error.field === PrizeKey.DiscountCode &&
            item.id === props.prizes[props.error.index].id
              ? props.error.error
              : undefined
          }
          currentValue={(item as ICouponPrize).discountCode ?? ""}
          onChange={(value) =>
            props.setPrizes((prev) =>
              prev.map((p) =>
                p.id === item.id ? { ...p, discountCode: value } : p,
              ),
            )
          }
        />
      ) : item.type === 2 ? (
        <ConnectedItems<IProduct>
          resourceName={{
            singular: "product",
            plural: "products",
          }}
          items={products}
          error={
            props.error &&
            props.error.field === PrizeKey.Products &&
            item.id === props.prizes[props.error.index].id
              ? props.error.error
              : undefined
          }
          connectedItems={
            ((item as IFreeProductPrize).products
              ?.map((productId) => products.find((p) => p.id === productId))
              .filter((p): p is IProduct => Boolean(p)) as IProduct[]) ?? []
          }
          action={{
            onRemove: (id: number) => {
              props.setPrizes((prev) =>
                prev.map((prize) =>
                  prize.id === item.id
                    ? {
                        ...prize,
                        products: (item as IFreeProductPrize).products?.filter(
                          (productId) => productId !== id,
                        ),
                      }
                    : prize,
                ),
              );
            },
            onSave: (products: IProduct[]) => {
              props.setPrizes((prev) =>
                prev.map((prize) =>
                  prize.id === item.id
                    ? ({
                        ...prize,
                        products: products.map((product) => product.id),
                      } as IFreeProductPrize)
                    : prize,
                ),
              );
            },
          }}
        />
      ) : null}
      <s-text color="subdued">
        {
          PRIZE_VALUES[PRIZE_LABELS[item.type] as unknown as PrizeType]
            .description
        }
      </s-text>
    </s-stack>
  );

  const renderWinningProbability = (item: IPrize) => (
    <s-stack rowGap="small">
      <s-text>Winning Probability</s-text>
      <s-stack direction="inline" columnGap="large">
        {[1, 2].map((mode) => (
          <button
            key={mode}
            className={`probability ${item.winningProbability.mode === mode ? "active" : ""}`}
            onClick={() =>
              props.setPrizes((prev) =>
                prev.map((prize) => {
                  if (prize.id !== item.id) return prize;
                  return {
                    ...prize,
                    winningProbability: {
                      ...prize.winningProbability,
                      mode: mode,
                      value: 0,
                    },
                  };
                }),
              )
            }
          >
            {mode === 1
              ? capitalize(WinningProbabilityMode.Percentage)
              : capitalize(WinningProbabilityMode.GameCreditCount)}
          </button>
        ))}
      </s-stack>
      <style>
        {`
        .probability {
          border: none;
          background: transparent;
          padding: 10px 40px;
          border-radius: 1.5rem;
        }

        .probability:hover {
          cursor: pointer;
          background: #EBEBEB;
        }

        .probability.active {
          background: #EBEBEB;
        }
      `}
      </style>
      <CustomTextfield
        required
        type="number"
        size="small"
        currentValue={item.winningProbability.value?.toString() || ""}
        min={0}
        max={item.winningProbability.mode === 1 ? 100 : undefined}
        suffix={item.winningProbability.mode === 1 ? "%" : undefined}
        error={
          props.error &&
          props.error.field === PrizeKey.WinningProbability &&
          item.id === props.prizes[props.error.index].id
            ? props.error.error
            : undefined
        }
        onChange={(value) => {
          props.setPrizes((prev) =>
            prev.map((prize) => {
              if (prize.id !== item.id) return prize;
              return {
                ...prize,
                winningProbability: {
                  ...prize.winningProbability,
                  value: Number(value),
                },
              };
            }),
          );
        }}
      />
      <s-text color="subdued">
        {
          WINNING_PROBABILITY_VALUES[
            WINNING_PROBABILITY_LABELS[item.winningProbability.mode]
          ].description
        }
      </s-text>
    </s-stack>
  );

  const InactiveItem = ({
    index,
    item,
    onEdit,
    onDelete,
  }: {
    index: number;
    item: IPrize;
    onEdit: () => void;
    onDelete: () => void;
  }) => {
    const { value, mode } = item.winningProbability;
    let suffix = "";
    if (mode === 1) {
      suffix = "%";
    } else {
      const ordinalSuffix = (n: number) => {
        if (n % 100 >= 11 && n % 100 <= 13) return "th";
        switch (n % 10) {
          case 1:
            return "st";
          case 2:
            return "nd";
          case 3:
            return "rd";
          default:
            return "th";
        }
      };
      suffix = `${value ? ordinalSuffix(value) : ordinalSuffix(0)} Credit`;
    }

    return (
      <s-clickable
        borderStyle="solid none none none"
        border="base"
        paddingInline="base"
        paddingBlock="small"
      >
        <s-grid gridTemplateColumns="1fr auto" gap="base" alignItems="center">
          <s-stack
            direction="inline"
            columnGap="small"
            paddingInlineStart="small"
            alignItems="center"
          >
            <s-heading>{index + 1}.</s-heading>
            <s-thumbnail
              alt={`Thumbnail for ${item.name}`}
              src={getFileUrl(item.imageFile) ?? "/image-placeholder.png"}
            />
            {}
            <s-text color={item.name.trim() === "" ? "subdued" : "base"}>
              {item.name.trim() === "" ? "No Name" : item.name}
            </s-text>
            <s-badge tone="info">{`${value ?? 0}${suffix}`}</s-badge>
          </s-stack>

          <s-stack direction="inline" columnGap="small">
            <s-button
              icon="edit"
              variant="tertiary"
              accessibilityLabel={`Edit Action for ${item.name}`}
              onClick={onEdit}
            />
            <s-button
              icon="x"
              variant="tertiary"
              commandFor="confirmation-modal"
              accessibilityLabel={`Delete Action for ${item.name}`}
              onClick={onDelete}
            />
          </s-stack>
        </s-grid>
      </s-clickable>
    );
  };

  const ActiveItem = ({
    item,
    onChange,
    onDelete,
  }: {
    item: IPrize;
    onChange: (item: Partial<IPrize>) => void;
    onDelete: () => void;
  }) => {
    return (
      <s-box padding="base large-300">
        <s-stack direction="inline" columnGap="small" justifyContent="end">
          <s-button
            icon="x"
            variant="tertiary"
            accessibilityLabel={`Delete Action for ${item.name}`}
            commandFor="confirmation-modal"
            onClick={onDelete}
          />
        </s-stack>
        <s-stack rowGap="large-200">
          <CustomTextfield
            required
            label="Prize Name"
            currentValue={item.name}
            onChange={(value) => onChange({ name: value })}
            error={
              props.error &&
              props.error.field === PrizeKey.Name &&
              item.id === props.prizes[props.error.index].id
                ? props.error.error
                : undefined
            }
          />
          {renderPrizeType(item)}
          {renderWinningProbability(item)}
          <CustomTextfield
            type="textarea"
            label="Congratulatory Message (Optional)"
            placeholder="Congratulations! You’ve won a free coupon code. Save it and use it on your next order to enjoy a surprise reward at checkout!"
            currentValue={item.message ?? ""}
            onChange={(value) => onChange({ message: value })}
          />
          <CustomDropZone
            label={"Image (Optional)"}
            acceptedTypes={[AcceptedFileType.PNG, AcceptedFileType.JPEG]}
            onChange={(file) =>
              props.setPrizes((prev) =>
                prev.map((prize) =>
                  prize.id === item.id
                    ? ({
                        ...prize,
                        imageFile: {
                          id: null,
                          url: file as File,
                        },
                      } as IPrize)
                    : prize,
                ),
              )
            }
            value={item.imageFile ? (item.imageFile.url as string) : undefined}
          />
        </s-stack>
      </s-box>
    );
  };

  const listMarkup = () => {
    if (!props.prizes || props.prizes.length === 0) return null;

    return (
      <>
        {props.prizes.map((item, index) => (
          <s-stack key={item.id}>
            {state.activeId === item.id ? (
              <ActiveItem
                item={item}
                onChange={(updated) =>
                  props.setPrizes((prev) =>
                    prev.map((p) =>
                      p.id === item.id ? { ...p, ...updated } : p,
                    ),
                  )
                }
                onDelete={() => handleChange(item.id, "deleteId")}
              />
            ) : (
              <InactiveItem
                index={index}
                item={item}
                onEdit={() => handleChange(item.id, "activeId")}
                onDelete={() => handleChange(item.id, "deleteId")}
              />
            )}
            {props.prizes && index !== props.prizes.length - 1 && <s-divider />}
          </s-stack>
        ))}
      </>
    );
  };

  const footerMarkup = () => {
    return (
      <s-clickable
        borderStyle="solid none none none"
        border="base"
        paddingInline="base"
        paddingBlock="small"
      >
        <s-button
          icon="plus-circle"
          variant={ButtonVariant.Tertiary}
          accessibilityLabel="Add Action for Prizes"
          onClick={() => {
            const newPrize: IPrize = {
              id:
                props.prizes.length > 0
                  ? props.prizes[props.prizes.length - 1].id + 1
                  : 0,
              name: "",
              type: 1,
              discountCode: "",
              message: "",
              products: [],
              winningProbability: {
                mode: 1,
                value: 0,
              },
              imageFile: {
                id: null,
                url: null,
              },
            };
            props.setPrizes((prev) => [...prev, newPrize]);
            handleChange(newPrize.id, "activeId");
          }}
        >
          Add Prizes
        </s-button>
      </s-clickable>
    );
  };

  return (
    <s-section padding="none">
      {listMarkup()}
      {footerMarkup()}
      <s-modal id="confirmation-modal" heading={`Delete Prize`}>
        <s-text>{`Are you sure you want to delete this prize? This action cannot be undone.`}</s-text>
        <s-button
          slot="secondary-actions"
          commandFor="confirmation-modal"
          command="--hide"
        >
          Close
        </s-button>
        <s-button
          slot="primary-action"
          variant={ButtonVariant.Primary}
          tone={ToneValue.Critical}
          commandFor="confirmation-modal"
          command="--hide"
          onClick={() => {
            props.setPrizes((prev) =>
              prev.filter((ele) => ele.id !== state.deleteId),
            );
            if (state.activeId === state.deleteId)
              handleChange(null, "activeId");
          }}
        >
          Delete
        </s-button>
      </s-modal>
    </s-section>
  );
};

export default PrizeList;
