/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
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
import {
  ConnectedItems,
  CustomInlineError,
  CustomTabs,
  Typography,
} from "../common";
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
      <CustomTabs
        label="Prize Type"
        options={Object.values(PrizeType).map((type, index) => ({
          label: capitalize(type),
          value: (index + 1).toString(),
        }))}
        currentValue={item.type.toString()}
        onChange={(value) => {
          const newType = Number(value);

          props.setPrizes((prev) =>
            prev.map((p) =>
              p.id === item.id
                ? {
                    ...p,
                    type: newType,
                    ...(newType === 1
                      ? { discountCode: "", products: [] }
                      : {}),
                    ...(newType === 2
                      ? { discountCode: null, products: [] }
                      : {}),
                  }
                : p,
            ),
          );
        }}
      />

      {item.type === 1 ? (
        <CustomTextfield
          id={`prizes-${PrizeKey.DiscountCode}-${props.error?.index}`}
          required
          size="small"
          detail={
            PRIZE_VALUES[PRIZE_LABELS[item.type] as unknown as PrizeType]
              .description
          }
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
        <s-stack>
          <ConnectedItems<IProduct>
            id={`prizes-${PrizeKey.Products}-${props.error?.index}`}
            resourceName={{
              singular: "product",
              plural: "products",
            }}
            items={products}
            // error={
            //   props.error &&
            //   props.error.field === PrizeKey.Products &&
            //   item.id === props.prizes[props.error.index].id
            //     ? props.error.error
            //     : undefined
            // }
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
                          products: (
                            item as IFreeProductPrize
                          ).products?.filter((productId) => productId !== id),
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
          <s-text color="subdued">
            {
              PRIZE_VALUES[PRIZE_LABELS[item.type] as unknown as PrizeType]
                .description
            }
          </s-text>
          <div
            className="mt-3"
            style={{
              display:
                props.error &&
                props.error.field === PrizeKey.Products &&
                item.id === props.prizes[props.error.index].id
                  ? "block"
                  : "none",
            }}
          >
            <CustomInlineError
              error={
                props.error &&
                props.error.field === PrizeKey.Products &&
                item.id === props.prizes[props.error.index].id
                  ? props.error.error
                  : undefined
              }
            />
          </div>
        </s-stack>
      ) : (
        <s-text color="subdued">
          {
            PRIZE_VALUES[PRIZE_LABELS[item.type] as unknown as PrizeType]
              .description
          }
        </s-text>
      )}
    </s-stack>
  );

  const renderWinningProbability = (item: IPrize) => (
    <s-stack rowGap="small">
      <CustomTabs
        label="Winning Probability"
        options={Object.values(WinningProbabilityMode).map(
          (probability, index) => ({
            label: capitalize(probability),
            value: (index + 1).toString(),
          }),
        )}
        currentValue={item.winningProbability.mode.toString()}
        onChange={(value) =>
          props.setPrizes((prev) =>
            prev.map((prize) => {
              if (prize.id !== item.id) return prize;
              return {
                ...prize,
                winningProbability: {
                  ...prize.winningProbability,
                  mode: Number(value),
                  value: 0,
                },
              };
            }),
          )
        }
      />
      <CustomTextfield
        id={`prizes-${PrizeKey.WinningProbability}-${props.error?.index}`}
        required
        type="number"
        size="small"
        detail={
          WINNING_PROBABILITY_VALUES[
            WINNING_PROBABILITY_LABELS[item.winningProbability.mode]
          ].description
        }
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
      <div
        className={`py-4 ps-4 pe-8 ${
          index === 0 ? "rounded-tl-[10px] rounded-tr-[10px]" : "rounded-none"
        }`}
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
              src={getFileUrl(item.imageFile) ?? "/image-placeholder.jpeg"}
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
      </div>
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
        <s-stack rowGap="large-500">
          <CustomTextfield
            id={`prizes-${PrizeKey.Name}-${props.error?.index}`}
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
            placeholder={
              PRIZE_VALUES[PRIZE_LABELS[item.type]].congratulatory_message
            }
            currentValue={item.message ?? ""}
            onChange={(value) => onChange({ message: value })}
          />
          <CustomDropZone
            label={"Image (Optional)"}
            acceptedTypes={[AcceptedFileType.PNG, AcceptedFileType.JPEG, AcceptedFileType.WEBP]}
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
          <div key={item.id}>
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
          </div>
        ))}
      </>
    );
  };

  const footerMarkup = () => {
    return (
      <div>
        {props.prizes.length > 0 && <s-divider />}
        <div
          className={`px-6 py-4 cursor-pointer ${
            props.prizes.length === 0
              ? "rounded-bl-[12px] rounded-br-[12px]"
              : "rounded-none"
          }`}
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
          <s-button
            icon="plus-circle"
            variant={ButtonVariant.Tertiary}
            accessibilityLabel="Add Action for Prizes"
          >
            Add Prizes
          </s-button>
        </div>
      </div>
    );
  };

  return (
    <s-stack id="prizes" rowGap="large-200">
      <Typography type="heading" text="Prizes & Probability" size="base" />
      <div
        className={`flex flex-col rounded-[12px] border-[0.66px] ${
          props.inlineError
            ? "border-[rgba(142,11,33,1)] bg-[rgba(254,209,215,1)]"
            : "border-[rgba(227,227,227,1)] bg-white"
        }`}
      >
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
      </div>
    </s-stack>
  );
};

export default PrizeList;
