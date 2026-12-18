import { FILE_TYPE_MAP } from "app/constants";
import {
  GET_APP_USAGE_RECORDS,
  GET_SUBSCRIPTION_USAGE_RECORDS,
  GET_FILE,
  GET_THEME_FONTS,
  GET_UPLOADED_FONT_FILES,
  GET_USAGE_RECORD_AMOUNTS,
  GET_WEBHOOK_SUBSCRIPTIONS,
  SHOP_SHOW,
  HAS_SELLING_PLAN_GROUPS,
  DISCOUNT_CODE_BY_CODE,
} from "./query";
import { HttpError } from "app/utils/error";
import {
  CREATE_APP_BACKEND_URL_DEFINITION,
  DISCOUNT_CODE_BASIC_CREATE,
  DISCOUNT_CODE_FREE_SHIPPING_CREATE,
  FILE_CREATE,
  FILE_DELETE,
  ORDER_EDIT_ADD_LINE_ITEM_DISCOUNT,
  ORDER_EDIT_ADD_VARIANT,
  ORDER_EDIT_BEGIN,
  ORDER_EDIT_COMMIT,
  ORDER_EDIT_SET_QUANTITY,
  SET_APP_METAFIELD,
  STAGED_UPLOADS_CREATE,
  WEBHOOK_SUBSCRIPTION_CREATE,
  WEBHOOK_SUBSCRIPTION_DELETE,
  WEBHOOK_SUBSCRIPTION_UPDATE,
} from "./mutation";

import {
  FileUploadStatus,
  WebhookSubscriptionFormat,
} from "app/constants/enums";

import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";

// Types
import type {
  ILineItem,
  ShopifyMutationError,
  ShopContext,
} from "app/definitions/types";
import type {
  WebhookSubscriptionTopic,
  FileUploadType,
} from "app/constants/enums";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import {
  extractThemeFontNames,
  extractUploadedFontNames,
} from "app/utils/fonts";
import { error, log } from "app/utils/logger";
import {
  graphqlWithThrottleRetry,
  sleep,
} from "app/utils/shopify-throttle.server";
import prisma from "app/db.server";

const stagedUploadsCreate = async (
  admin: AdminApiContext,
  file: { name: string; type: any; size: any },
  input: { resourceType: string; mimeType: string },
) => {
  try {
    const [response] = await resolveAll([
      admin.graphql(STAGED_UPLOADS_CREATE, {
        variables: {
          input: [
            {
              filename: file.name,
              fileSize: file.size.toString(),
              mimeType: input.mimeType,
              httpMethod: "POST",
              resource: input.resourceType,
            },
          ],
        },
      }),
    ]);

    const { stagedUploadsCreate } = response.data;

    if (stagedUploadsCreate.userErrors.length > 0) {
      throw new HttpError(
        stagedUploadsCreate.userErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", "),
      );
    }

    return prepareSuccessResponse(
      stagedUploadsCreate.stagedTargets[0],
      "Staged Upload Created Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Create Staged Upload");
  }
};

const uploadToStagedTarget = async (
  target: {
    parameters: { name: string; value: string }[];
    resourceUrl: string;
    url: string;
  },
  file: File,
): Promise<Response> => {
  const { url, parameters } = target;
  const form = new FormData();

  parameters.forEach(({ name, value }) => {
    form.append(name, value);
  });
  form.append("file", file);

  try {
    const response = await fetch(url, {
      method: "POST",
      body: form,
    });

    if (!response.ok) {
      throw new HttpError(response.statusText, response.status);
    }
    return prepareSuccessResponse(null, "Uploaded to Shopify Successully");
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Upload to Shopify");
  }
};

const registerAsset = async (
  admin: AdminApiContext,
  resourceUrl: string,
  alt: string,
  contentType: string,
): Promise<Response> => {
  try {
    const [response] = await resolveAll([
      admin.graphql(FILE_CREATE, {
        variables: {
          files: {
            alt: alt,
            contentType: contentType,
            originalSource: resourceUrl,
          },
        },
      }),
    ]);
    const { fileCreate } = response.data;

    if (fileCreate.userErrors.length > 0) {
      throw new HttpError(
        fileCreate.userErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", "),
      );
    }
    return prepareSuccessResponse(
      fileCreate.files[0],
      "File Created Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Create File");
  }
};

const fetchFile = async (
  admin: AdminApiContext,
  fileID: string,
  field: "url" | "status",
): Promise<Response> => {
  if (!fileID) {
    throw new HttpError("Missing file ID", 400);
  }

  try {
    const [response] = await resolveAll([admin.graphql(GET_FILE(fileID))]);
    const { node } = response.data;

    if (!node) {
      return prepareFailedResponse("File Node Not found", null, 404);
    }

    switch (field) {
      case "url": {
        const url = node.image?.url ?? node.originalSource?.url;
        return prepareSuccessResponse(
          { id: node.id, url },
          "File Fetched Successfully",
        );
      }
      case "status": {
        const status = node.status ?? node.preview?.status;
        return prepareSuccessResponse(
          { id: node.id, status },
          "File Fetched Successfully",
        );
      }
      default:
        throw new HttpError("Invalid Field Requested", 400);
    }
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed To Fetch File");
  }
};

const fileStatusPoll = async (
  admin: AdminApiContext,
  fileId: string,
  interval: number = 1000,
  maxAttempts: number = 30,
): Promise<any> => {
  let attempts = 0;
  while (attempts < maxAttempts) {
    const fileResponse = await fetchFile(admin, fileId, "status");
    const fileObj = await fileResponse.json();
    const { status } = fileObj.data;
    if (status === FileUploadStatus.FAILED) {
      return prepareFailedResponse(
        "File Failed to Upload",
        "File Status Failed",
      );
    } else if (status === FileUploadStatus.READY) {
      return prepareSuccessResponse(status, "File Status Ready");
    }
    await new Promise((resolve) => setTimeout(resolve, interval));
    attempts++;
  }
  return prepareFailedResponse(
    "File did not become ready in time",
    "File Status Polling Timeout",
  );
};

const uploadToStorage = async (
  admin: AdminApiContext,
  file: File | null,
  alt: string,
  uploadType: FileUploadType,
): Promise<Response> => {
  try {
    if (file) {
      if (!(file instanceof File)) {
        throw new HttpError("Invalid File", 400);
      }
    } else {
      throw new HttpError("No File to Upload", 400);
    }

    const config = FILE_TYPE_MAP[uploadType];

    // Stage 1- Create staged upload target
    const stagedResponse = await stagedUploadsCreate(admin, file, {
      resourceType: config.resource,
      mimeType: config.mime,
    });
    const stagedTarget = await stagedResponse.json();
    if (stagedTarget.error) {
      throw new Error(stagedTarget.error);
    }

    // Stage 2 - Upload file to target URL
    const uploadResponse = await uploadToStagedTarget(stagedTarget.data, file);
    const uploadFile = await uploadResponse.json();
    if (uploadFile.error) {
      throw new Error(uploadFile.error);
    }

    // Stage 3 - Register file asset for the staged target
    const registeredResponse = await registerAsset(
      admin,
      stagedTarget.data.resourceUrl,
      alt,
      config.content,
    );
    const registeredFile = await registeredResponse.json();
    if (registeredFile.error) {
      throw new Error(registeredFile.error);
    }

    // Stage 4 - Wait for file to turn "UPLOADED" → "READY"
    const statusResponse = await fileStatusPoll(admin, registeredFile.data.id);
    const status = await statusResponse.json();
    if (status.error) {
      throw new Error(status.error);
    }

    // Stage 5 - Fetch the file url from Shopify
    const readyResponse = await fetchFile(admin, registeredFile.data.id, "url");
    const readyFile = await readyResponse.json();
    if (readyFile.error) {
      throw new Error(readyFile.error);
    }

    return prepareSuccessResponse(
      readyFile.data,
      `File ${file?.name} Uploaded Successfully`,
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, `Failed to Upload File ${file?.name}`);
  }
};

const deleteFromStorage = async (
  admin: AdminApiContext,
  files: string[],
): Promise<Response> => {
  try {
    await admin.graphql(FILE_DELETE, { variables: { fileIds: files } });
    return prepareSuccessResponse(
      null,
      "Files Deleted From Storage Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Delete Files From Storage");
  }
};

const beginOrderEdit = async (context: ShopContext, orderID: number) => {
  try {
    const response = await fetch(
      `https://${context.shop}/admin/api/2025-10/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": context.accessToken,
        },
        body: JSON.stringify({
          query: ORDER_EDIT_BEGIN,
          variables: {
            id: `gid://shopify/Order/${orderID}`,
          },
        }),
      },
    );

    const body = await response.json();
    if (!response.ok || body.errors) {
      console.error("GraphQL error:", body.errors ?? body);
      throw new Error("Failed to begin order edit from Shopify");
    }
    const { orderEditBegin } = body.data;

    if (orderEditBegin.userErrors.length > 0) {
      throw new HttpError(
        orderEditBegin.userErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", "),
      );
    }
    return prepareSuccessResponse(
      orderEditBegin.calculatedOrder,
      "Order Edit Begun Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Begin Order Edit");
  }
};

const insertVariantOrderEdit = async (
  context: ShopContext,
  orderID: string,
  variantID: number,
  quantity: number,
  allowDuplicates: boolean,
) => {
  try {
    const response = await fetch(
      `https://${context.shop}/admin/api/2025-10/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": context.accessToken,
        },
        body: JSON.stringify({
          query: ORDER_EDIT_ADD_VARIANT,
          variables: {
            id: orderID,
            variantId: `gid://shopify/ProductVariant/${variantID}`,
            quantity: quantity,
            allowDuplicates: allowDuplicates,
          },
        }),
      },
    );
    const body = await response.json();
    if (!response.ok || body.errors) {
      console.error("GraphQL error:", body.errors ?? body);
      throw new Error("Failed to insert variant in order from Shopify");
    }

    const { orderEditAddVariant } = body.data;

    if (orderEditAddVariant.userErrors.length > 0) {
      throw new HttpError(
        `[${variantID}] ${orderEditAddVariant.userErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", ")}`,
      );
    }
    return prepareSuccessResponse(
      orderEditAddVariant,
      `Variant ${variantID} Inserted to Order Edit Successfully`,
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      `Failed to Insert Variant ${variantID} To Order Edit`,
    );
  }
};

const applyDiscountOrderEdit = async (
  context: ShopContext,
  orderID: string,
  variantID: number,
  lineItemID: string,
  discount: {
    description: string;
    percentValue: number;
  },
) => {
  try {
    const response = await fetch(
      `https://${context.shop}/admin/api/2025-10/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": context.accessToken,
        },
        body: JSON.stringify({
          query: ORDER_EDIT_ADD_LINE_ITEM_DISCOUNT,
          variables: {
            id: orderID,
            lineItemId: lineItemID,
            discount: discount,
          },
        }),
      },
    );

    const body = await response.json();
    if (!response.ok || body.errors) {
      console.error("GraphQL error:", body.errors ?? body);
      throw new Error("Failed to apply discount to order from Shopify");
    }
    const { orderEditAddLineItemDiscount } = body.data;

    if (orderEditAddLineItemDiscount.userErrors.length > 0) {
      throw new HttpError(
        `[${variantID}] ${orderEditAddLineItemDiscount.userErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", ")}`,
      );
    }
    return prepareSuccessResponse(
      orderEditAddLineItemDiscount,
      `Discount Applied to Variant [${variantID}] In Order Edit Successfully`,
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      `Failed to Apply Discount to Variant [${variantID}] In Order Edit`,
    );
  }
};

const commitOrderEdit = async (
  context: ShopContext,
  orderID: string,
  notify: boolean,
  note: string,
) => {
  try {
    const response = await fetch(
      `https://${context.shop}/admin/api/2025-10/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": context.accessToken,
        },
        body: JSON.stringify({
          query: ORDER_EDIT_COMMIT,
          variables: {
            id: orderID,
            notifyCustomer: notify,
            staffNote: note,
          },
        }),
      },
    );

    const body = await response.json();
    if (!response.ok || body.errors) {
      console.error("GraphQL error:", body.errors ?? body);
      throw new Error("Failed to commit order edit on Shopify");
    }

    const { orderEditCommit } = body.data;

    if (orderEditCommit.userErrors.length > 0) {
      throw new HttpError(
        orderEditCommit.userErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", "),
      );
    }
    return prepareSuccessResponse(
      orderEditCommit.order,
      "Order Edit Committed Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Commit Order Edit");
  }
};

const incrementVariantQuantity = async (
  context: ShopContext,
  orderID: string,
  variantID: number,
  lineItem: {
    id: string;
    quantity: number;
  },
) => {
  try {
    const response = await fetch(
      `https://${context.shop}/admin/api/2025-10/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": context.accessToken,
        },
        body: JSON.stringify({
          query: ORDER_EDIT_SET_QUANTITY,
          variables: {
            id: orderID,
            lineItemId: lineItem.id,
            quantity: lineItem.quantity + 1,
          },
        }),
      },
    );

    const body = await response.json();
    if (!response.ok || body.errors) {
      console.error("GraphQL error:", body.errors ?? body);
      throw new Error(
        "Failed to increment variant quantity in order from Shopify",
      );
    }

    const { orderEditSetQuantity } = body.data;

    if (orderEditSetQuantity.userErrors.length > 0) {
      throw new HttpError(
        orderEditSetQuantity.userErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", "),
      );
    }
    return prepareSuccessResponse(
      orderEditSetQuantity,
      `Variant [${variantID}] Quantity Incremented in Order Edit Successfully`,
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      `Failed To Increment Variant [${variantID}] Quantity Order Edit`,
    );
  }
};

const stageOrderEdit = async (
  context: ShopContext,
  orderID: string,
  variantID: number,
  lineItems: ILineItem[],
  allowDuplicates: boolean,
) => {
  try {
    const existingLine = lineItems.find(
      (lineItem: ILineItem) =>
        lineItem.variant.id === `gid://shopify/ProductVariant/${variantID}` &&
        lineItem.discountedUnitPriceSet.shopMoney.amount * lineItem.quantity ===
          0,
    );

    if (existingLine) {
      // Increment Quantity of Product
      const [incrementResponse] = await resolveAll([
        incrementVariantQuantity(context, orderID, variantID, existingLine),
      ]);
      if (incrementResponse.error) throw new Error(incrementResponse.error);
    } else {
      // Insert Product
      const [insertResponse] = await resolveAll([
        insertVariantOrderEdit(context, orderID, variantID, 1, allowDuplicates),
      ]);
      if (insertResponse.error) throw new Error(insertResponse.error);
      const { calculatedLineItem } = insertResponse.data;

      const [discountResponse] = await resolveAll([
        applyDiscountOrderEdit(
          context,
          orderID,
          variantID,
          calculatedLineItem.id,
          {
            description: "Free Product",
            percentValue: 100,
          },
        ),
      ]);
      if (discountResponse.error) throw new Error(discountResponse.error);
    }
    return prepareSuccessResponse(null, "Order Edit Staged Successfully");
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Stage Order Edit");
  }
};

const addVariantsToOrder = async (
  context: ShopContext,
  orderID: number,
  productVariants: number[],
  allowDuplicates: boolean,
  notify: boolean,
  note: string,
) => {
  try {
    // Stage 1 - Begin Order Edit
    const [beginResponse] = await resolveAll([
      beginOrderEdit(context, orderID),
    ]);
    if (beginResponse.error) throw new Error(beginResponse.error);
    const { id, lineItems } = beginResponse.data;

    // Stage 2 - Stage Order Edit
    for (const variantID of productVariants) {
      const [stageResponse] = await resolveAll([
        stageOrderEdit(
          context,
          id,
          variantID,
          lineItems.nodes,
          allowDuplicates,
        ),
      ]);
      if (stageResponse.error) throw new Error(stageResponse.error);
    }

    // Stage 3 - Commit Order Edit
    const [commitResponse] = await resolveAll([
      commitOrderEdit(context, id, notify, note),
    ]);
    if (commitResponse.error) throw new Error(commitResponse.error);

    return prepareSuccessResponse(
      commitResponse.data,
      `${productVariants.length === 1 ? "Variant" : "Variants"} Added To Order Successfully`,
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      `Failed to Add ${productVariants.length === 1 ? "Variant" : "Variants"} To Order`,
    );
  }
};

export const getWebhookSubscriptions = async (admin: AdminApiContext) => {
  try {
    const [response] = await resolveAll([
      admin.graphql(GET_WEBHOOK_SUBSCRIPTIONS),
    ]);
    if (response.error) throw new Error();
    return prepareSuccessResponse(
      response.data.webhookSubscriptions.nodes,
      "Webhook Subscriptions Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      "Failed To Fetch Webhook Subscriptions",
    );
  }
};

const getWebhookByTopic = async (
  admin: AdminApiContext,
  topic: WebhookSubscriptionTopic,
) => {
  try {
    if (!topic) throw new HttpError("Missing Topic Name", 400);
    const [webhookResponse] = await resolveAll([
      getWebhookSubscriptions(admin),
    ]);
    if (webhookResponse.error) throw new Error(webhookResponse.error);

    const webhook = webhookResponse.data.find(
      (sub: { topic: string }) => sub.topic === topic,
    );
    if (!webhook) {
      return prepareSuccessResponse(
        null,
        `${topic} Webhook Subscription Does Not Exist`,
      );
    }
    return prepareSuccessResponse(
      webhook,
      `${topic} Webhook Subscription Fetched Successfully`,
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      `Failed To Fetch ${topic} Webhook Subscription`,
    );
  }
};

const updateWebhookSubscription = async (
  admin: AdminApiContext,
  webhookID: string,
  relativeUri: string,
) => {
  try {
    const [response] = await resolveAll([
      admin.graphql(WEBHOOK_SUBSCRIPTION_UPDATE, {
        variables: {
          id: webhookID,
          webhookSubscription: {
            format: WebhookSubscriptionFormat.JSON,
            callbackUrl: `${process.env.SHOPIFY_APP_URL}/webhooks/app/${relativeUri}`,
          },
        },
      }),
    ]);
    if (response.error) throw new Error(response.error);

    const { webhookSubscription, userErrors } =
      response.data.webhookSubscriptionUpdate;
    if (userErrors.length > 0) {
      throw new HttpError(
        userErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", "),
      );
    }
    return prepareSuccessResponse(
      webhookSubscription,
      `Webhook Subscription [${webhookID.split("/").pop()}] Updated Successfully`,
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      `Failed To Update Webhook Subscription [${webhookID.split("/").pop()}]`,
    );
  }
};

const deleteWebhookSubscription = async (
  admin: AdminApiContext,
  topic: WebhookSubscriptionTopic,
) => {
  try {
    const [webhookResponse] = await resolveAll([
      getWebhookByTopic(admin, topic),
    ]);
    if (webhookResponse.error) throw new Error(webhookResponse.error);

    if (!webhookResponse.data) {
      return prepareSuccessResponse(
        webhookResponse.data,
        webhookResponse.message,
      );
    }

    const [response] = await resolveAll([
      admin.graphql(WEBHOOK_SUBSCRIPTION_DELETE, {
        variables: {
          id: webhookResponse.data.id,
        },
      }),
    ]);
    if (response.error) throw new Error(response.error);

    const { deletedWebhookSubscriptionId, userErrors } =
      response.data.webhookSubscriptionDelete;
    if (userErrors.length > 0) {
      throw new HttpError(
        userErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", "),
      );
    }

    return prepareSuccessResponse(
      deletedWebhookSubscriptionId,
      `${topic} Webhook Subscription Deleted Successfully`,
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      `Failed To Delete ${topic} Webhook Subscription`,
    );
  }
};

/**
 * ⚠️ Note:
 * `relativeUri` must match a route under `/webhooks/app/...`.
 */
const createWebhookSubscription = async (
  admin: AdminApiContext,
  topic: WebhookSubscriptionTopic,
  relativeUri: string,
) => {
  try {
    const [webhookResponse] = await resolveAll([
      getWebhookByTopic(admin, topic),
    ]);
    if (webhookResponse.error) throw new Error(webhookResponse.error);

    if (webhookResponse.data) {
      const currentUrl = webhookResponse.data.endpoint?.callbackUrl;
      const baseUrl = currentUrl.substring(0, currentUrl.indexOf(".com") + 4);
      if (baseUrl !== process.env.SHOPIFY_APP_URL) {
        const [updateResponse] = await resolveAll([
          updateWebhookSubscription(
            admin,
            webhookResponse.data.id,
            relativeUri,
          ),
        ]);
        if (updateResponse.error) throw new Error(updateResponse.error);
        return prepareSuccessResponse(
          updateResponse.data,
          updateResponse.message,
        );
      }
      return prepareSuccessResponse(
        webhookResponse.data,
        `${topic} Webhook Subscription Already Exists`,
      );
    }

    const [response] = await resolveAll([
      admin.graphql(WEBHOOK_SUBSCRIPTION_CREATE, {
        variables: {
          topic: topic,
          webhookSubscription: {
            format: WebhookSubscriptionFormat.JSON,
            callbackUrl: `${process.env.SHOPIFY_APP_URL}/webhooks/app/${relativeUri}`,
          },
        },
      }),
    ]);

    if (response.error) throw new Error(response.error);
    const { webhookSubscription, userErrors } =
      response.data.webhookSubscriptionCreate;

    if (userErrors.length > 0) {
      throw new HttpError(
        userErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", "),
      );
    }
    return prepareSuccessResponse(
      webhookSubscription,
      `${topic} Webhook Subscription Created Succesfully`,
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      `Failed To Create ${topic} Webhook Subscription`,
    );
  }
};

type UsageLineItem = {
  usageRecords: {
    nodes: { createdAt: string; price: { amount: string } }[];
    pageInfo: PageInfo;
  };
};

type PageInfo = { hasNextPage: boolean; endCursor: string | null };

type AppUsageRecordsPage = {
  currentAppInstallation: {
    allSubscriptions: {
      nodes: { id: string; test: boolean; lineItems: UsageLineItem[] }[];
      pageInfo: PageInfo;
    };
  };
};

// Every usage charge created in the date range (UTC, both days included).
const getAppUsageRecords = async (
  admin: AdminApiContext,
  dateRange: { startDate: string; endDate: string },
) => {
  try {
    const start = new Date(`${dateRange.startDate}T00:00:00Z`).getTime();
    const end = new Date(`${dateRange.endDate}T23:59:59.999Z`).getTime();
    const records: { createdAt: string; amount: number }[] = [];

    // Adds a page's records in range. Records come newest first, so this
    // returns the cursor of the next page only while older ones can still be in
    // range. A subscription has at most one line item with usage records.
    const collect = (lineItems: UsageLineItem[]): string | null => {
      let next: string | null = null;
      for (const { usageRecords } of lineItems) {
        for (const { createdAt, price } of usageRecords.nodes) {
          const time = new Date(createdAt).getTime();
          if (time >= start && time <= end) {
            records.push({ createdAt, amount: Number(price.amount) });
          }
        }
        const oldest = usageRecords.nodes.at(-1);
        if (
          usageRecords.pageInfo.hasNextPage &&
          oldest &&
          new Date(oldest.createdAt).getTime() >= start
        ) {
          next = usageRecords.pageInfo.endCursor;
        }
      }
      return next;
    };

    let cooldownMs = 0;
    let subscriptionsAfter: string | null = null;
    do {
      await sleep(cooldownMs);
      const page: { data: AppUsageRecordsPage; cooldownMs: number } =
        await graphqlWithThrottleRetry<AppUsageRecordsPage>(
          admin,
          GET_APP_USAGE_RECORDS,
          { subscriptionsAfter },
        );
      cooldownMs = page.cooldownMs;
      const { nodes, pageInfo } = page.data.currentAppInstallation.allSubscriptions;

      for (const subscription of nodes) {
        // Test subscriptions aren't real revenue, so production leaves them out.
        if (process.env.NODE_ENV === "production" && subscription.test) continue;

        let usageRecordsAfter = collect(subscription.lineItems);
        while (usageRecordsAfter) {
          await sleep(cooldownMs);
          const older: {
            data: { node: { lineItems: UsageLineItem[] } | null };
            cooldownMs: number;
          } = await graphqlWithThrottleRetry(
            admin,
            GET_SUBSCRIPTION_USAGE_RECORDS,
            { id: subscription.id, usageRecordsAfter },
          );
          cooldownMs = older.cooldownMs;
          if (!older.data.node) throw new Error("Subscription not found");
          usageRecordsAfter = collect(older.data.node.lineItems);
        }
      }

      subscriptionsAfter = pageInfo.hasNextPage ? pageInfo.endCursor : null;
    } while (subscriptionsAfter);

    return prepareSuccessResponse(
      records,
      "App Usage Records Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch App Usage Records");
  }
};

// Shopify accepts at most 250 IDs in one `nodes(ids:)` query; sending every
// charge ID of a busy campaign at once fails with MAX_INPUT_SIZE_EXCEEDED.
const USAGE_RECORD_BATCH_SIZE = 250;

type UsageRecordNodes = {
  nodes: ({ id?: string; price?: { amount?: string } } | null)[];
};

const getUsageRecordAmounts = async (
  admin: AdminApiContext,
  chargeIDs: string[],
): Promise<Response> => {
  try {
    const amountById: Record<string, number> = {};
    const uniqueIDs = [...new Set(chargeIDs)];

    // One batch at a time, waiting out the rate limit between them, so a
    // large campaign doesn't get THROTTLED.
    let cooldownMs = 0;
    for (let i = 0; i < uniqueIDs.length; i += USAGE_RECORD_BATCH_SIZE) {
      await sleep(cooldownMs);
      const response = await graphqlWithThrottleRetry<UsageRecordNodes>(
        admin,
        GET_USAGE_RECORD_AMOUNTS,
        { ids: uniqueIDs.slice(i, i + USAGE_RECORD_BATCH_SIZE) },
      );
      cooldownMs = response.cooldownMs;

      for (const node of response.data.nodes ?? []) {
        if (node?.id && node?.price?.amount != null) {
          amountById[node.id] = Number(node.price.amount);
        }
      }
    }

    return prepareSuccessResponse(amountById, "Usage Record Amounts Fetched");
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Usage Record Amounts");
  }
};

const getShopDetails = async (admin: AdminApiContext) => {
  try {
    const [response] = await resolveAll([admin.graphql(SHOP_SHOW)]);
    if (response.error) {
      throw new Error(response.error);
    }
    return prepareSuccessResponse(
      response.data.shop,
      "Shop Details Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Shop Details");
  }
};

const getShopFonts = async (admin: AdminApiContext): Promise<Response> => {
  try {
    const [themeResponse, filesResponse] = await resolveAll([
      admin.graphql(GET_THEME_FONTS),
      admin.graphql(GET_UPLOADED_FONT_FILES, { variables: { first: 50 } }),
    ]);

    const settingsContent =
      themeResponse?.data?.themes?.nodes?.[0]?.files?.nodes?.[0]?.body?.content;
    const themeFonts = settingsContent
      ? extractThemeFontNames(settingsContent)
      : [];

    const uploadedFiles = (filesResponse?.data?.files?.nodes ?? []) as {
      alt: string | null;
      url: string;
    }[];
    const uploadedFonts = extractUploadedFontNames(uploadedFiles);

    const merged = Array.from(new Set([...themeFonts, ...uploadedFonts]));

    return prepareSuccessResponse(merged, "Shop Fonts Fetched Successfully");
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Shop Fonts");
  }
};

const setAppBackendUrlMetafield = async (admin: AdminApiContext) => {
  const ctx = "shopify.server.ts";
  try {
    const shopResponse = await admin.graphql(SHOP_SHOW);
    const shopResult = await shopResponse.json();
    const shopGid = shopResult.data?.shop?.id;
    if (!shopGid) {
      throw new Error("Could not resolve shop GID for metafield write");
    }

    const currentUrl = process.env.SHOPIFY_APP_URL || "";
    const isLocalDev = currentUrl?.includes("trycloudflare.com");

    if (isLocalDev) {
      log(ctx, "Skipping metafield update for local dev tunnel", {
        currentUrl,
      });
      return prepareSuccessResponse(
        null,
        "Skipped metafield update (local dev tunnel)",
      );
    }

    // Check the current value first — skip the write entirely if it's
    // already correct, so a normal reauth (the common case) doesn't do
    // an unnecessary mutation. Still self-corrects if the value ever
    // drifts (e.g. after a redeploy to a new domain).
    const [existingResponse] = await resolveAll([
      admin.graphql(
        `query GetAppBackendUrlMetafield {
          shop {
            metafield(namespace: "$app:gamification", key: "app_backend_url") {
              value
            }
          }
        }`,
      ),
    ]);

    if (existingResponse.error) throw new Error(existingResponse.error);
    const existingValue = existingResponse.data?.shop?.metafield?.value;

    log(ctx, "Comparing app_backend_url metafield", {
      existingValue,
      currentUrl,
    });

    if (existingValue === currentUrl) {
      log(ctx, "App backend URL metafield already up to date", {
        existingValue,
      });
      return prepareSuccessResponse(
        null,
        "App backend URL metafield already up to date",
      );
    }

    // Ensure the metafield definition exists with storefront read access,
    // so the checkout extension can query it via the Storefront API.
    // Idempotent — safe to call on every reauth. userErrors here are
    // non-fatal (e.g. "already exists") and only logged, never thrown,
    // so a definition hiccup never blocks the value write below.
    const [definitionResponse] = await resolveAll([
      admin.graphql(CREATE_APP_BACKEND_URL_DEFINITION, {
        variables: {
          definition: {
            name: "App Backend URL",
            namespace: "$app:gamification",
            key: "app_backend_url",
            type: "single_line_text_field",
            ownerType: "SHOP",
            access: { storefront: "PUBLIC_READ" },
          },
        },
      }),
    ]);

    if (definitionResponse.error) throw new Error(definitionResponse.error);
    const { userErrors: definitionErrors } =
      definitionResponse.data.metafieldDefinitionCreate;

    if (definitionErrors.length > 0) {
      log(
        ctx,
        "Metafield definition create returned userErrors (likely already exists)",
        definitionErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", "),
      );
    }

    const [metafieldResponse] = await resolveAll([
      admin.graphql(SET_APP_METAFIELD, {
        variables: {
          metafields: [
            {
              ownerId: shopGid,
              namespace: "$app:gamification",
              key: "app_backend_url",
              type: "single_line_text_field",
              value: currentUrl,
            },
          ],
        },
      }),
    ]);

    if (metafieldResponse.error) throw new Error(metafieldResponse.error);
    const { metafields, userErrors: metafieldErrors } =
      metafieldResponse.data.metafieldsSet;

    if (metafieldErrors.length > 0) {
      throw new HttpError(
        metafieldErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", "),
      );
    }
    log(ctx, "App backend URL metafield set successfully", { currentUrl });
    return prepareSuccessResponse(
      metafields,
      "App backend URL metafield set successfully",
    );
  } catch (err) {
    error(ctx, "Failed to set app_backend_url metafield", err);
    return prepareFailedResponse(
      err,
      "Failed to set app_backend_url metafield",
    );
  }
};

const getCurrentThemeId = async (admin: AdminApiContext) => {
  const response = await admin.graphql(`#graphql
    query GetCurrentTheme {
      themes(first: 1, roles: [MAIN]) {
        nodes {
          id
        }
      }
    }
  `);
  const result = await response.json();
  // Returns something like "gid://shopify/OnlineStoreTheme/147484147861"
  return result.data?.themes?.nodes?.[0]?.id ?? null;
};

async function isDevelopmentStore(admin: AdminApiContext): Promise<boolean> {
  try {
    const response = await admin.graphql(`#graphql
      query GetShopPlan {
        shop {
          myshopifyDomain
          plan {
            partnerDevelopment
          }
        }
      }
    `);

    const data = await response.json();

    if (!data.data?.shop?.plan) {
      return false;
    }

    const { myshopifyDomain, plan } = data.data.shop;
    log(myshopifyDomain, `isDevelopmentStore: ${plan.partnerDevelopment}`);

    return plan.partnerDevelopment === true;
  } catch (err) {
    console.error(
      "[billing] isDevelopmentStore failed, defaulting to live:",
      err,
    );
    return false;
  }
}

const upsertShopOnInstall = async (admin: AdminApiContext, shop: string) => {
  const ctx = "shopify.server.ts/upsertShopOnInstall";
  try {
    const [shopResponse] = await resolveAll([getShopDetails(admin)]);
    const shopData = shopResponse.data ?? null;
    log(
      ctx,
      `Fetched shop details for ${shop}: ${JSON.stringify({
        id: shopData?.id ?? null,
        domain: shopData?.myshopifyDomain ?? null,
        name: shopData?.name ?? null,
        plan: `${shopData.plan?.displayName ?? null} | ${shopData.plan?.shopifyPlus ?? null} (partner development=${shopData.plan?.partnerDevelopment ? "enabled" : "disabled"})`,
        firstName: shopData.billingAddress?.firstName ?? null,
        lastName: shopData?.billingAddress?.lastName ?? null,
        email: shopData?.email ?? shopData?.contactEmail ?? null,
        phone: shopData?.billingAddress?.phone ?? null,
        country: shopData?.billingAddress?.country ?? null,
        createdAt: shopData?.createdAt ?? null,
      })}`,
    );

    const contactEmail = shopData?.email ?? shopData?.contactEmail ?? null;
    const contactPhone = shopData?.billingAddress?.phone ?? null;
    const firstName = shopData?.billingAddress?.firstName ?? null;
    const lastName = shopData?.billingAddress?.lastName ?? null;
    log(
      ctx,
      `Shop details for ${shop}: email=${contactEmail}, phone=${contactPhone}, firstName=${firstName}, lastName=${lastName}`,
    );

    let claimedInstall = false;
    const shopRow = await prisma.shop.findUnique({ where: { domain: shop } });

    // Fresh install: this only succeeds if no row exists yet for this
    // shop — the unique constraint on `shop` makes it the atomic claim.
    if (!shopRow) {
      await prisma.shop.create({
        data: {
          domain: shop,
          contactEmail,
          contactPhone,
          firstName,
          lastName,
        },
      });
      log(ctx, `Created new Shop row for ${shop}`);
      claimedInstall = true;
    } else {
      // Row already exists. Only a genuine reinstall (previously uninstalled)
      // should re-trigger the welcome flow — claim it atomically so a second
      // concurrent afterAuth call for the same reinstall can't double-send.
      log(
        ctx,
        `Shop row already exists for ${shop}, checking if it's a reinstall`,
      );
      const claimed = await prisma.shop.updateMany({
        where: { domain: shop, uninstalledAt: { not: null } },
        data: {
          installedAt: new Date(),
          uninstalledAt: null,
          contactEmail,
          contactPhone,
          firstName,
          lastName,
        },
      });
      claimedInstall = claimed.count === 1;
      log(ctx, `Reinstall check for ${shop}: claimedInstall=${claimedInstall}`);
    }

    return prepareSuccessResponse(
      { claimedInstall, contactEmail, firstName },
      "Shop contact info synced",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to sync shop contact info");
  }
};

const getHasSubscriptions = async (
  admin: AdminApiContext,
): Promise<Response> => {
  try {
    const response = await admin.graphql(HAS_SELLING_PLAN_GROUPS);
    const result = await response.json();
    const hasSubscriptions =
      (result.data?.sellingPlanGroups?.nodes?.length ?? 0) > 0;
    return prepareSuccessResponse(
      hasSubscriptions,
      "Subscription Plans Checked Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Check Subscription Plans");
  }
};

const createDiscountCode = async (
  context: ShopContext,
  kind: "AMOUNT_OFF" | "FREE_SHIPPING",
  input: Record<string, unknown>,
) => {
  try {
    const isFreeShipping = kind === "FREE_SHIPPING";
    const response = await fetch(
      `https://${context.shop}/admin/api/2026-04/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": context.accessToken,
        },
        body: JSON.stringify({
          query: isFreeShipping
            ? DISCOUNT_CODE_FREE_SHIPPING_CREATE
            : DISCOUNT_CODE_BASIC_CREATE,
          variables: { input },
        }),
      },
    );

    const body = await response.json();
    if (!response.ok || body.errors) {
      console.error("GraphQL error:", body.errors ?? body);
      const busy =
        response.status === 429 ||
        response.status >= 500 ||
        JSON.stringify(body.errors ?? "").includes("THROTTLED");
      // 503 = worth retrying, 400 = will fail again
      throw new HttpError(
        "Failed to create discount code on Shopify",
        busy ? 503 : 400,
      );
    }

    const result =
      body.data[
        isFreeShipping
          ? "discountCodeFreeShippingCreate"
          : "discountCodeBasicCreate"
      ];

    if (result.userErrors.length > 0) {
      const taken = result.userErrors.some(
        (e: ShopifyMutationError & { code?: string }) => e.code === "TAKEN",
      );
      throw new HttpError(
        result.userErrors
          .map((e: ShopifyMutationError) => `${e.field}: ${e.message}`)
          .join(", "),
        taken ? 409 : 422,
      );
    }
    return prepareSuccessResponse(
      result.codeDiscountNode.id,
      "Discount Code Created Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Create Discount Code");
  }
};

const getDiscountByCode = async (context: ShopContext, code: string) => {
  try {
    const response = await fetch(
      `https://${context.shop}/admin/api/2026-04/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": context.accessToken,
        },
        body: JSON.stringify({
          query: DISCOUNT_CODE_BY_CODE,
          variables: { code },
        }),
      },
    );

    const body = await response.json();
    if (!response.ok || body.errors) {
      console.error("GraphQL error:", body.errors ?? body);
      throw new Error("Failed to fetch discount code from Shopify");
    }
    return prepareSuccessResponse(
      body.data.codeDiscountNodeByCode?.id ?? null,
      "Discount Code Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Discount Code");
  }
};

export {
  uploadToStorage,
  deleteFromStorage,
  addVariantsToOrder,
  createWebhookSubscription,
  deleteWebhookSubscription,
  getAppUsageRecords,
  getUsageRecordAmounts,
  getShopDetails,
  getShopFonts,
  setAppBackendUrlMetafield,
  getCurrentThemeId,
  isDevelopmentStore,
  upsertShopOnInstall,
  getHasSubscriptions,
  createDiscountCode,
  getDiscountByCode,
};
