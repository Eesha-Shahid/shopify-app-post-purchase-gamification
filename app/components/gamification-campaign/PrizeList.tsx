/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useCallback, useEffect, useState } from "react";
import { useLocation, useRouteLoaderData } from "react-router";
import { capitalize } from "app/utils";
import { getFileUrl } from "app/utils/file";
import { PrizeListProps } from "./types";
import {
  PRIZE_VALUES,
  PRIZE_LABELS,
  WINNING_PROBABILITY_LABELS,
  WINNING_PROBABILITY_VALUES,
  createDefaultCouponAutoGenerateConfig,
} from "app/constants";
import {
  AcceptedFileType,
  ButtonVariant,
  PrizeType,
  ToneValue,
  WinningProbabilityMode,
} from "app/constants/enums";
import {
  CouponMode,
  ICouponPrize,
  IFreeProductPrize,
  IPrize,
  IProduct,
} from "app/definitions/types";
import {
  CustomTabs,
  Typography,
  ConnectedItems,
  CustomDropzone,
  CustomTextfield,
  CustomInlineError,
  CouponAutoGenerateForm,
} from "app/components";

const PrizeList = ({
  prizes,
  setPrizes,
  inlineError,
  error,
}: PrizeListProps) => {
  const location = useLocation();
  const routeId = location.pathname.includes(
    "/app/create-gamification-campaign",
  )
    ? "routes/app.create-gamification-campaign"
    : "routes/app.gamification-campaign.$id";

  const { products, hasSubscriptions } = useRouteLoaderData(routeId) as {
    products: IProduct[];
    hasSubscriptions: boolean;
  };
  const [state, setState] = useState<{
    activeId: number | null;
    deleteId: number | null;
  }>({
    activeId: prizes && prizes.length > 0 ? prizes[0].id : null,
    deleteId: null,
  });

  enum PrizeKey {
    Name = "name",
    DiscountCode = "discountCode",
    CouponAutoGenerate = "couponAutoGenerate",
    Products = "products",
    WinningProbability = "winningProbability",
    WinnerLimit = "winnerLimit",
  }

  const handleChange = useCallback((value: unknown, fieldName: string) => {
    setState((prev) => ({ ...prev, [fieldName]: value }));
  }, []);

  useEffect(() => {
    if (error && prizes.length > 0) {
      if (error.index < 0) {
        handleChange(null, "activeId");
      } else {
        const item = prizes[error.index];
        handleChange(item.id, "activeId");
      }
    }
  }, [error]);

  const renderPrizeType = (item: IPrize) => {
    // Prize Type tab values. Coupon is split into its two modes directly
    // in this row — there's no separate "Coupon Mode" control below it.
    const PRIZE_TYPE_TAB_VALUES = {
      CouponEnterCode: "COUPON_ENTER_CODE",
      CouponAutoGenerate: "COUPON_AUTO_GENERATE",
      FreeProduct: "FREE_PRODUCT",
      CustomPrize: "CUSTOM_PRIZE",
      NoPrize: "NO_PRIZE",
    } as const;

    const currentTabValue = (() => {
      if (item.type === 1) {
        return (item as ICouponPrize).couponMode === "AUTO_GENERATE"
          ? PRIZE_TYPE_TAB_VALUES.CouponAutoGenerate
          : PRIZE_TYPE_TAB_VALUES.CouponEnterCode;
      }
      if (item.type === 2) return PRIZE_TYPE_TAB_VALUES.FreeProduct;
      if (item.type === 3) return PRIZE_TYPE_TAB_VALUES.CustomPrize;
      return PRIZE_TYPE_TAB_VALUES.NoPrize;
    })();

    const handlePrizeTypeTabChange = (tabValue: string) => {
      // Clicking the tab that is already active shouldn't wipe anything.
      if (tabValue === currentTabValue) return;

      setPrizes((prev) =>
        prev.map((p) => {
          if (p.id !== item.id) return p;

          switch (tabValue) {
            case PRIZE_TYPE_TAB_VALUES.CouponEnterCode:
              return {
                ...p,
                type: 1,
                couponMode: "MANUAL" as CouponMode,
                discountCode: "",
                products: [],
                couponAutoGenerate: null,
              };
            case PRIZE_TYPE_TAB_VALUES.CouponAutoGenerate:
              return {
                ...p,
                type: 1,
                couponMode: "AUTO_GENERATE" as CouponMode,
                discountCode: null,
                products: [],
                couponAutoGenerate: createDefaultCouponAutoGenerateConfig(),
              };
            case PRIZE_TYPE_TAB_VALUES.FreeProduct:
              return {
                ...p,
                type: 2,
                discountCode: null,
                products: [],
                couponAutoGenerate: null,
              };
            case PRIZE_TYPE_TAB_VALUES.CustomPrize:
              return { ...p, type: 3, discountCode: null, couponAutoGenerate: null };
            default:
              return {
                ...p,
                type: 4,
                discountCode: null,
                couponAutoGenerate: null,
                winnerLimit: null,
              };
          }
        }),
      );
    };

    return (
      <s-stack rowGap="small">
        <CustomTabs
          label="Prize Type"
          options={[
            {
              label: "Coupon (Enter Code)",
              value: PRIZE_TYPE_TAB_VALUES.CouponEnterCode,
            },
            {
              label: "Coupon (Auto-Generate)",
              value: PRIZE_TYPE_TAB_VALUES.CouponAutoGenerate,
            },
            { label: "Free Product", value: PRIZE_TYPE_TAB_VALUES.FreeProduct },
            { label: "Custom Prize", value: PRIZE_TYPE_TAB_VALUES.CustomPrize },
            { label: "No Prize", value: PRIZE_TYPE_TAB_VALUES.NoPrize },
          ]}
          currentValue={currentTabValue}
          onChange={handlePrizeTypeTabChange}
        />

        {item.type === 1 ? (
          ((item as ICouponPrize).couponMode ?? "MANUAL") === "MANUAL" ? (
            <CustomTextfield
              id={`prizes-${PrizeKey.DiscountCode}-${error?.index}`}
              required
              size="small"
              detail={
                PRIZE_VALUES[PRIZE_LABELS[item.type] as unknown as PrizeType]
                  .description
              }
              error={
                error &&
                error.field === PrizeKey.DiscountCode &&
                item.id === prizes[error.index].id
                  ? error.error
                  : undefined
              }
              currentValue={(item as ICouponPrize).discountCode ?? ""}
              onChange={(value) =>
                setPrizes((prev) =>
                  prev.map((p) =>
                    p.id === item.id ? { ...p, discountCode: value } : p,
                  ),
                )
              }
            />
          ) : (
            <>
              <CouponAutoGenerateForm
                value={(item as ICouponPrize).couponAutoGenerate!}
                hasSubscriptions={hasSubscriptions}
                error={
                  error &&
                  error.field === PrizeKey.CouponAutoGenerate &&
                  item.id === prizes[error.index].id
                    ? { field: error.subField, message: error.error }
                    : undefined
                }
                onChange={(config) =>
                  setPrizes((prev) =>
                    prev.map((p) =>
                      p.id === item.id
                        ? { ...p, couponAutoGenerate: config }
                        : p,
                    ),
                  )
                }
              />
              {error &&
                error.field === PrizeKey.CouponAutoGenerate &&
                !error.subField &&
                item.id === prizes[error.index].id && (
                  <s-text tone="critical">{error.error}</s-text>
                )}
            </>
          )
        ) : item.type === 2 ? (
          <s-stack>
            <ConnectedItems<IProduct>
              id={`prizes-${PrizeKey.Products}-${error?.index}`}
              resourceName={{
                singular: "product",
                plural: "products",
              }}
              items={products}
              connectedItems={
                ((item as IFreeProductPrize).products
                  ?.map((productId) => products.find((p) => p.id === productId))
                  .filter((p): p is IProduct => Boolean(p)) as IProduct[]) ?? []
              }
              action={{
                onRemove: (id: number) => {
                  setPrizes((prev) =>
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
                  setPrizes((prev) =>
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
                  error &&
                  error.field === PrizeKey.Products &&
                  item.id === prizes[error.index].id
                    ? "block"
                    : "none",
              }}
            >
              <CustomInlineError
                error={
                  error &&
                  error.field === PrizeKey.Products &&
                  item.id === prizes[error.index].id
                    ? error.error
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
  };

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
          setPrizes((prev) =>
            prev.map((prize) => {
              if (prize.id !== item.id) return prize;
              return {
                ...prize,
                winnerLimit: Number(value) === 2 ? null : prize.winnerLimit,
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
        id={`prizes-${PrizeKey.WinningProbability}-${error?.index}`}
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
          error &&
          error.field === PrizeKey.WinningProbability &&
          item.id === prizes[error.index].id
            ? error.error
            : undefined
        }
        onChange={(value) => {
          setPrizes((prev) =>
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

  const renderWinnerLimit = (item: IPrize) => (
    <s-stack rowGap="small">
      <s-checkbox
        label="Set a maximum number of prizes available to be won"
        checked={item.winnerLimit != null}
        onInput={(e) => {
          const checked = e.currentTarget.checked;
          setPrizes((prev) =>
            prev.map((prize) =>
              prize.id === item.id
                ? { ...prize, winnerLimit: checked ? 1 : null }
                : prize,
            ),
          );
        }}
      />
      {item.winnerLimit != null && (
        <CustomTextfield
          id={`prizes-${PrizeKey.WinnerLimit}-${error?.index}`}
          type="number"
          size="small"
          label="Maximum Allocated Prize Quantity"
          detail={
            '*If this number is exceeded, it will fall back to "no prize" for subsequent winners.'
          }
          min={1}
          currentValue={item.winnerLimit ? item.winnerLimit.toString() : ""}
          error={
            error &&
            error.field === PrizeKey.WinnerLimit &&
            item.id === prizes[error.index].id
              ? error.error
              : undefined
          }
          onChange={(value) =>
            setPrizes((prev) =>
              prev.map((prize) =>
                prize.id === item.id
                  ? { ...prize, winnerLimit: value === "" ? 0 : Number(value) }
                  : prize,
              ),
            )
          }
        />
      )}
    </s-stack>
  );

  const renderInactiveItem = ({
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
              src={getFileUrl(item.imageFile)}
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
              interestFor="edit-tooltip"
              accessibilityLabel={`Edit Action for ${item.name}`}
              onClick={onEdit}
            />
            <s-tooltip id="edit-tooltip">Edit</s-tooltip>
            <s-button
              icon="delete"
              variant="tertiary"
              tone="critical"
              interestFor="delete-tooltip"
              commandFor="confirmation-modal"
              accessibilityLabel={`Delete Action for ${item.name}`}
              onClick={onDelete}
            />
            <s-tooltip id="delete-tooltip">Delete</s-tooltip>
          </s-stack>
        </s-grid>
      </div>
    );
  };

  const renderActiveItem = ({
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
            icon="delete"
            variant="tertiary"
            tone="critical"
            accessibilityLabel={`Delete Action for ${item.name}`}
            interestFor="delete-tooltip"
            commandFor="confirmation-modal"
            onClick={onDelete}
          />
          <s-tooltip id="delete-tooltip">Delete</s-tooltip>
        </s-stack>
        <s-stack rowGap="large-500">
          <CustomTextfield
            id={`prizes-${PrizeKey.Name}-${error?.index}`}
            required
            label="Prize Name"
            currentValue={item.name}
            onChange={(value) => onChange({ name: value })}
            error={
              error &&
              error.field === PrizeKey.Name &&
              item.id === prizes[error.index].id
                ? error.error
                : undefined
            }
          />
          {renderPrizeType(item)}
          {renderWinningProbability(item)}
          {item.type !== 4 &&
            item.winningProbability.mode === 1 &&
            renderWinnerLimit(item)}
          <CustomTextfield
            type="textarea"
            label="Congratulatory Message (Optional)"
            placeholder={
              PRIZE_VALUES[PRIZE_LABELS[item.type]].congratulatory_message
            }
            currentValue={item.message ?? ""}
            onChange={(value) => onChange({ message: value })}
          />
          <CustomDropzone
            label={"Image (Optional)"}
            acceptedTypes={[
              AcceptedFileType.PNG,
              AcceptedFileType.JPEG,
              AcceptedFileType.WEBP,
            ]}
            onChange={(file) =>
              setPrizes((prev) =>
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
    if (!prizes || prizes.length === 0) return null;

    return (
      <>
        {prizes.map((item, index) => (
          <div key={item.id}>
            {state.activeId === item.id
              ? renderActiveItem({
                  item,
                  onChange: (updated) =>
                    setPrizes((prev) =>
                      prev.map((p) =>
                        p.id === item.id ? { ...p, ...updated } : p,
                      ),
                    ),
                  onDelete: () => handleChange(item.id, "deleteId"),
                })
              : renderInactiveItem({
                  index,
                  item,
                  onEdit: () => handleChange(item.id, "activeId"),
                  onDelete: () => handleChange(item.id, "deleteId"),
                })}
            {prizes && index !== prizes.length - 1 && <s-divider />}
          </div>
        ))}
      </>
    );
  };

  const footerMarkup = () => {
    return (
      <div>
        {prizes.length > 0 && <s-divider />}
        <div
          className={`px-6 py-4 cursor-pointer ${
            prizes.length === 0
              ? "rounded-bl-[12px] rounded-br-[12px]"
              : "rounded-none"
          }`}
          onClick={() => {
            const newPrize: IPrize = {
              id: prizes.length > 0 ? prizes[prizes.length - 1].id + 1 : 0,
              name: "",
              type: 1,
              couponMode: "MANUAL" as CouponMode,
              discountCode: "",
              couponAutoGenerate: null,
              message: "",
              products: [],
              winnerLimit: null,
              winningProbability: {
                mode: 1,
                value: 0,
              },
              imageFile: {
                id: null,
                url: null,
              },
            };
            setPrizes((prev) => [...prev, newPrize]);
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
          inlineError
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
              setPrizes((prev) =>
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
