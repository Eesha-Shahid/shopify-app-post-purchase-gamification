import { useLocation, useRouteLoaderData } from "@remix-run/react";
import { BlockStack } from "@shopify/polaris";
import { ConnectedItems, CustomDropzone, CustomList, CustomTabs, CustomTextfield, FormSection, Typography } from "app/components";
import { PRIZE_LABELS, PRIZE_VALUES, WINNING_PROBABILITY_LABELS, WINNING_PROBABILITY_VALUES } from "app/constants";
import { PrizeType, WinningProbabilityMode, AcceptedFileType } from "app/constants/enums";
import { ICouponPrize, IFreeProductPrize, IPrize, IProduct } from "app/definitions/types";
import { capitalize, getFileUrl, ResponsePayload } from "app/utils";
import { useEffect, useState } from "react";
import { PrizeListProps } from "./types";

const PrizeList = (props: PrizeListProps) => {
  const location = useLocation();
  const routeId =
    location.pathname.includes("/app/create-gamification-campaign")
      ? "routes/app.create-gamification-campaign"
      : "routes/app.gamification-campaign.$id";

  const { data } = useRouteLoaderData(routeId) as ResponsePayload<{ products: IProduct[] }>;
  const { products } = data;
  const [ activeId, setActiveId ] = useState<number | null>(props.prizes && props.prizes.length > 0
    ? props.prizes[0].id
    : null);

  useEffect(() => {
    if (props.error && props.prizes.length > 0) {
      if (props.error.index < 0 ) {
        setActiveId(null)
      }
      else {
        const item = props.prizes[props.error.index]
        setActiveId(item.id)
      }
    }
  }, [props.error])

  const renderPrizeType = (item: IPrize) => (
    <BlockStack gap={"400"}>
      <CustomTabs
        title="Prize Type"
        options={Object.values(PrizeType).map((type, i) => ({
          id: String(i + 1),
          content: capitalize(type),
          accessibilityLabel: capitalize(type),
        }))}
        currentValue={capitalize(PRIZE_LABELS[item.type])}
        onChange={(type) =>
          props.setPrizes((prev) =>
            prev.map((prize) => {
              if (prize.id !== item.id) return prize;
              const value = PRIZE_VALUES[type as PrizeType].value;
              return {
                ...prize,
                type: value,
                ...(type === PrizeType.Coupon && { discountCode: "" }),
                ...(type === PrizeType.FreeProduct && { products: [] }),
              } as ICouponPrize | IFreeProductPrize;
            })
          )
        }
      />
      {item.type === 1 ? (
        <CustomTextfield
          label=""
          width={150}
          currentValue={(item as ICouponPrize).discountCode ?? ''}
          error={
            props.error && props.error.field === "discountCode"  && item.id === props.prizes[props.error.index].id
              ? props.error.error
              : undefined
          }
          onChange={(value) =>
            props.setPrizes((prev) =>
              prev.map((prize) => {
                if (prize.id !== item.id) return prize;
                return { ...prize, discountCode: value } as ICouponPrize;
              }),
            )
          }
        />
      ) : item.type === 2 ? (
        <ConnectedItems<IProduct>
          labelHidden
          resourceName={{
            singular: "product",
            plural: "products",
          }}
          items={products}
          error={
            props.error && props.error.field === "products"  && item.id === props.prizes[props.error.index].id
              ? props.error.error
              : undefined
          }
          connectedItems={(item as IFreeProductPrize).products?.
            map(productId => products.find(p => p.id === productId)).
            filter((p): p is IProduct => Boolean(p)) as IProduct[]
          }
          action={{
            onRemove: (id: number) => {
              props.setPrizes((prev) =>
                prev.map(prize => 
                  prize.id === item.id 
                    ? {
                      ...prize,
                      products: (item as IFreeProductPrize).products?.
                        filter(productId => productId !== id)
                    }
                    : prize
                )
              )
            },
            onSave: (products: IProduct[]) => {
              props.setPrizes((prev) =>
                prev.map((prize) => 
                  prize.id === item.id 
                    ? {
                      ...prize,
                      products: products.map(product => product.id)
                    } as IFreeProductPrize
                    : prize
                )
              )
            },
          }}
          isSubmitting={props.isSubmitting}
        />
      ) : null}
      <Typography type='subtitle' text={PRIZE_VALUES[PRIZE_LABELS[item.type]].description} />
    </BlockStack>
  );

  const renderWinningProbability = (item: IPrize) => (
    <BlockStack gap={"400"}>
      <CustomTabs
        title="Winning Probability"
        options={Object.values(WinningProbabilityMode).map((type, i) => ({
          id: String(i + 1),
          content: capitalize(type),
          accessibilityLabel: capitalize(type),
        }))}
        currentValue={capitalize(
          WINNING_PROBABILITY_LABELS[item.winningProbability.mode],
        )}
        onChange={(value) =>
          props.setPrizes(prev =>
            prev.map((prize) => {
              if (prize.id !== item.id) return prize;
              const numValue =
                WINNING_PROBABILITY_VALUES[value as WinningProbabilityMode].value;
              return {
                ...prize,
                winningProbability: {
                  ...prize.winningProbability,
                  mode: numValue,
                  value: 0,
                },
              };
            }),
          )
        }
      />
      <CustomTextfield
        label=""
        min={0}
        max={item.winningProbability.mode === 1 ? 100 : undefined}
        width={150}
        type="number"
        error={
          props.error && props.error.field === "winningProbability"  && item.id === props.prizes[props.error.index].id
            ? props.error.error
            : undefined
        }
        currentValue={item.winningProbability.value ? String(item.winningProbability.value) : ""}
        suffix={item.winningProbability.mode === 1 ? "%" : undefined}
        subtitle={WINNING_PROBABILITY_VALUES[WINNING_PROBABILITY_LABELS[item.winningProbability.mode]].description}
        onChange={(value) =>
          props.setPrizes(prev =>
            prev.map((prize) =>
              prize.id === item.id
                ? {
                    ...prize,
                    winningProbability: {
                      ...prize.winningProbability,
                      value: Number(value),
                    },
                  }
                : prize,
            ),
          )
        }
      />
    </BlockStack>
  );

  const generateActiveHeader = (id: number) => {
    const item = props.prizes.find(
      (ele) => ele.id === id,
    ) as unknown as IPrize & { index: number };

    return (
      <CustomTextfield
        label="Prize Name"
        currentValue={item.name}
        error={
          props.error && props.error.field === "name"  && item.id === props.prizes[props.error.index].id
            ? props.error.error
            : undefined
        }
        onChange={(value) =>
          props.setPrizes(prev =>
            prev.map((prize) =>
              prize.id === item.id
                ? {
                    ...prize,
                    name: value,
                  } as IPrize
                : prize,
            ),
          )
        }
      />
    );
  };

  const generateActiveItem = (id: number) => {
    const item = props.prizes.find(
      (ele) => ele.id === id,
    ) as unknown as any;
    return (
      <BlockStack gap={'1200'}>
        {renderPrizeType(item)}
        {renderWinningProbability(item)}
        <CustomTextfield
          label="Congratulatory Message (Optional)"
          placeholder={
            "Congratulations! You’ve won a free coupon code. Save it and use it on your next order to enjoy a surprise reward at checkout!"
          }
          multiline={4}
          currentValue={item.message as string}
          onChange={(value) =>
            props.setPrizes(prev =>
              prev.map((prize) =>
                prize.id === item.id
                  ? {
                      ...prize,
                      message: value,
                    } as IPrize
                  : prize,
              ),
            )
          }
        />
        <CustomDropzone
          label="Image (Optional)"
          title="Upload New"
          subtitle="Accepts .jpg, .png"
          acceptedTypes={[AcceptedFileType.JPEG, AcceptedFileType.PNG]}
          onChange={(file) =>
            props.setPrizes(prev =>
              prev.map((prize) =>
                prize.id === item.id
                  ? {
                      ...prize,
                      imageFile: {
                        id: null, 
                        url: file as File
                      },
                    } as IPrize
                  : prize,
              ),
            )
          }
          value={item.imageFile ? item.imageFile.url : null}
        />
      </BlockStack>
    );
  };

  return (
    <CustomList
      includeIcon
      title="Prizes And Probability"
      activeId={{ value: activeId, onChange: (value) => setActiveId(value)}}
      resourceName={{
        singular: "prize and probability",
        plural: "prizes and probability",
      }}
      data={props.prizes.map((item) => {
        const { value, mode } = item.winningProbability;
        let suffix = "";
        if (mode === 1) {
          suffix = "%";
        } else {
          const ordinalSuffix = (n: number) => {
            if (n % 100 >= 11 && n % 100 <= 13) return "th";
            switch (n % 10) {
              case 1: return "st";
              case 2: return "nd";
              case 3: return "rd";
              default: return "th";
            }
          };
          suffix = `${value ? ordinalSuffix(value) : ordinalSuffix(0)} Credit`;
        }

        return {
          ...item,
          title: item.name,
          img: getFileUrl(item.imageFile),
          status: `${value ?? 0}${suffix}`,
        };
      })}
      onDataChange={(listData) => {
        props.setPrizes((prev) => ({
          ...prev,
          prizes: listData as unknown as IPrize[]
        }))
      }}
      onItemAppend={() => {
        const newPrize: IPrize = {
          id: props.prizes.length > 0
            ? props.prizes[props.prizes.length-1].id + 1
            : 0,
          name: "",
          type: 1,
          discountCode: "",
          message: "",
          winningProbability: {
            mode: 1,
            value: 0,
          },
          imageFile: {
            id: null, 
            url: null
          },
        }
        props.setPrizes(prev => [...prev, newPrize])
        setActiveId(newPrize.id)
      }}
      onItemPop={(id) => {
        props.setPrizes(prev => prev.filter(ele => ele.id !== id))
        if (activeId === id) setActiveId(null)
      }}
      renderActiveHeader={generateActiveHeader}
      renderActiveItem={generateActiveItem}
    />
  )
}

export default PrizeList;