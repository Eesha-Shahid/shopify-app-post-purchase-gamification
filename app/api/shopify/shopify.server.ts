import { FILE_TYPE_MAP } from "app/constants";
import {
  GET_APP_USAGE_RECORDS,
  GET_FILE,
  GET_THEME_FILE,
  GET_THEMES,
  GET_WEBHOOK_SUBSCRIPTIONS,
  SHOP_SHOW,
} from "./query";
import { HttpError } from "app/utils/error";
import {
  FILE_CREATE,
  FILE_DELETE,
  ORDER_EDIT_ADD_LINE_ITEM_DISCOUNT,
  ORDER_EDIT_ADD_VARIANT,
  ORDER_EDIT_BEGIN,
  ORDER_EDIT_COMMIT,
  ORDER_EDIT_SET_QUANTITY,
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

const getAppUsageRecords = async (
  admin: AdminApiContext,
  dateRange: { startDate: string; endDate: string },
) => {
  try {
    const allUsageRecords = [];

    let subscriptionsAfter = null;
    const subscriptionsFirst = 250;
    const usageRecordsFirst = 250;

    while (true) {
      const [records] = await resolveAll([
        admin.graphql(GET_APP_USAGE_RECORDS, {
          variables: {
            subscriptionsFirst,
            subscriptionsAfter,
            usageRecordsFirst,
          },
        }),
      ]);

      if (records.error) throw new Error(records.error);

      const { allSubscriptions } = records.data.currentAppInstallation;

      for (const subEdge of allSubscriptions.edges) {
        const subscription = subEdge.node;

        for (const lineItem of subscription.lineItems) {
          const usageConnection = lineItem.usageRecords;

          for (const usageEdge of usageConnection.edges) {
            const record = usageEdge.node;

            allUsageRecords.push({
              subscriptionId: subscription.id,
              subscriptionStatus: subscription.status,
              lineItemId: lineItem.id,
              usageRecordId: record.id,
              description: record.description,
              createdAt: record.createdAt,
              amount: Number(record.price.amount),
              currencyCode: record.price.currencyCode,
            });
          }
        }
      }

      // Pagination for subscriptions
      if (!allSubscriptions.pageInfo.hasNextPage) {
        break;
      }

      subscriptionsAfter = allSubscriptions.pageInfo.endCursor;
    }

    // Filter by dateRange
    const start = new Date(`${dateRange.startDate}T00:00:00Z`).getTime();
    const end = new Date(`${dateRange.endDate}T23:59:59Z`).getTime();

    const result = allUsageRecords.filter((record: { createdAt: Date }) => {
      const createdAt = new Date(record.createdAt).getTime();
      return createdAt >= start && createdAt <= end;
    }) as {}[];

    return prepareSuccessResponse(
      result,
      "App Usage Records Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch App Usage Records");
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

async function getMainThemeId(
  admin: AdminApiContext,
): Promise<string | undefined> {
  try {
    const response = await admin.graphql(GET_THEMES);
    const responseJson = await response.json();

    const themes = responseJson?.data?.themes?.edges ?? [];
    const mainTheme = themes.find(
      (t: { node: { role: string } }) => t.node.role === "MAIN",
    );

    return mainTheme ? mainTheme.node.id : undefined;
  } catch (error) {
    console.error("Failed to fetch main theme ID", error);
    return undefined;
  }
}

async function getSettingsData(
  admin: AdminApiContext,
  themeId: string,
): Promise<Record<string, unknown> | undefined> {
  try {
    const response = await admin.graphql(GET_THEME_FILE, {
      variables: { id: themeId },
    });

    const result = await response.json();

    const files =
      result?.data?.theme?.files?.nodes ??
      ([] as Array<{
        filename?: string;
        body?: { __typename?: string; content?: string | null } | null;
      }>);

    const settingsFile = files.find(
      (f: { filename: string }) => f.filename === "config/settings_data.json",
    );

    if (!settingsFile) {
      console.warn(
        `config/settings_data.json not found for theme ${themeId}. Files returned:`,
        files.map((f: { filename: string }) => f.filename),
      );
      return undefined;
    }

    const body = settingsFile.body;
    if (!body || body.__typename !== "OnlineStoreThemeFileBodyText") {
      console.warn(
        `Unexpected body type for settings_data.json: ${body?.__typename}`,
      );
      return undefined;
    }

    const rawContent = body.content ?? "";

    // Remove a single multi-line comment block if present
    const cleaned = rawContent.replace(/\/\*[\s\S]*?\*\//g, "");

    return JSON.parse(cleaned);
  } catch (error) {
    console.error("Failed to fetch or parse theme settings_data.json", error);
    return undefined;
  }
}

function getThemeAppEmbedStatuses(parsedData: { current?: { blocks: Record<string, unknown> } } | undefined) {
  const APP_KEY = "post-purchase-gamification";
  const GAME_BAR_KEY = "/blocks/game-bar/";
  const ICON_WIDGET_KEY = "/blocks/icon-widget/";

  let gameBarEnabled: boolean | undefined;
  let iconWidgetEnabled: boolean | undefined;

  try {
    const blocks = parsedData?.current?.blocks;
    if (!blocks) {
      // No blocks at all => both effectively disabled
      return {
        gameBarEnabled: false,
        iconWidgetEnabled: false,
        anyMissingOrDisabled: true,
      };
    }

    for (const blockId of Object.keys(blocks)) {
      const block = blocks[blockId];
      const type = block?.type as string | undefined;
      if (!type || !type.includes(APP_KEY)) continue;

      const isEnabled = block.disabled !== true;

      if (type.includes(GAME_BAR_KEY)) {
        gameBarEnabled = isEnabled;
      }

      if (type.includes(ICON_WIDGET_KEY)) {
        iconWidgetEnabled = isEnabled;
      }
    }

    // If a specific block was never found, treat it as disabled
    const gb = gameBarEnabled === true;
    const iw = iconWidgetEnabled === true;

    const anyMissingOrDisabled = !gb || !iw;

    return {
      gameBarEnabled: gb,
      iconWidgetEnabled: iw,
      anyMissingOrDisabled,
    };
  } catch (error) {
    console.error("Failed to evaluate app embed statuses", error);
    return {
      gameBarEnabled: false,
      iconWidgetEnabled: false,
      anyMissingOrDisabled: true,
    };
  }
}

export {
  uploadToStorage,
  deleteFromStorage,
  addVariantsToOrder,
  createWebhookSubscription,
  deleteWebhookSubscription,
  getAppUsageRecords,
  getShopDetails,
  getMainThemeId,
  getSettingsData,
  getThemeAppEmbedStatuses
};
