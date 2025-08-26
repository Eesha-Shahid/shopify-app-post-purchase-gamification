import { redirect } from "@remix-run/node";
import { FILE_TYPE_MAP } from "app/constants";
import { FileUploadStatus, type FileUploadType } from "app/constants/enums";
import { authenticate } from "app/api/shopify.server";
import { FILE_CREATE, FILE_DELETE, STAGED_UPLOADS_CREATE } from "./mutation";
import { GET_FILE } from "./query";
import { HttpError } from "app/utils/error";
import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";

const stagedUploadsCreate = async(
  admin: any,
  file: { name: any; type: any; size: any },
  input: { resourceType: string; mimeType: string },
) => {
  try {
    const [ response ] = await resolveAll([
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
          .map((e: any) => `${e.field}: ${e.message}`)
          .join(", "),
      );
    }

    return prepareSuccessResponse(
      stagedUploadsCreate.stagedTargets[0],
      "Staged Upload Created Successfully",
    );
  } catch (error: any) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Create Staged Upload");
  }
}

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
      throw new HttpError(response.statusText, response.status)
    }
    return prepareSuccessResponse(null, "Uploaded to Shopify Successully");
  } catch (error: any) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Upload to Shopify");
  }
};

const registerAsset = async (
  admin: any,
  resourceUrl: string,
  alt: string,
  contentType: string,
): Promise<Response> => {
  try {
    const [ response ] = await resolveAll([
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
          .map((e: any) => `${e.field}: ${e.message}`)
          .join(", "),
      );
    }
    return prepareSuccessResponse(
      fileCreate.files[0],
      "File Created Successfully",
    );
  } catch (error: any) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Create File");
  }
};

const fetchFile = async (
  admin: any,
  fileID: string,
  field: "url" | "status",
): Promise<Response> => {
  if (!fileID) {
    throw new HttpError("Missing file ID", 400);
  }

  try {
    const [ response ] = await resolveAll([ admin.graphql(GET_FILE(fileID)) ]);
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
  } catch (error: any) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed To Fetch File");
  }
};

const fileStatusPoll = async (
  admin: any,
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
      return prepareFailedResponse("File Failed to Upload", "File Status Failed")
    }
    else if (status === FileUploadStatus.READY) {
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
  request: Request,
  file: File | null,
  alt: string,
  uploadType: FileUploadType,
): Promise<Response> => {
  try {
    const { admin } = await authenticate.admin(request);

    if (!admin) {
      return redirect("/app/auth");
    }

    if (file) {
      if (!(file instanceof File)) {
        throw new HttpError("Invalid File", 400)
      }
    } else {
      throw new HttpError("No File to Upload", 400)
    }

    const config = FILE_TYPE_MAP[uploadType]

    // Stage 1- Create staged upload target
    const stagedResponse = await stagedUploadsCreate(admin, file, {
      resourceType: config.resource,
      mimeType: config.mime,
    });
    const stagedTarget = await stagedResponse.json();
    if (stagedTarget.error) {
      throw new Error(stagedTarget.error)
    }

    // Stage 2 - Upload file to target URL      
    const uploadResponse = await uploadToStagedTarget(stagedTarget.data, file);
    const uploadFile = await uploadResponse.json();
    if (uploadFile.error) {
      throw new Error(uploadFile.error)
    }

    // Stage 3 - Register file asset for the staged target
    const registeredResponse = await registerAsset(admin, stagedTarget.data.resourceUrl, alt, config.content);
    const registeredFile = await registeredResponse.json();
    if (registeredFile.error) {
      throw new Error(registeredFile.error)
    }

    // Stage 4 - Wait for file to turn "UPLOADED" → "READY"
    const statusResponse = await fileStatusPoll(admin, registeredFile.data.id);
    const status = await statusResponse.json();
    if (status.error) {
      throw new Error(status.error)
    }

    // Stage 5 - Fetch the file url from Shopify
    const readyResponse = await fetchFile(admin, registeredFile.data.id, "url");
    const readyFile = await readyResponse.json();
    if (readyFile.error) {
      throw new Error(readyFile.error)
    }

    return prepareSuccessResponse(
      readyFile.data,
      `File ${file?.name} Uploaded Successfully`,
    );
  } catch (error: any) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, `Failed to Upload File ${file?.name}`);
  }
};

const deleteFromStorage = async (
  request: Request,
  files: string[],
): Promise<Response> => {
  try {
    const { admin } = await authenticate.admin(request);

    if (!admin) {
      return redirect("/app/auth");
    }

    await admin.graphql(FILE_DELETE, { variables: { fileIds: files } });
    return prepareSuccessResponse(
      null,
      "Files Deleted From Storage Successfully",
    );
  } catch (error: any) {
    return prepareFailedResponse(error, "Failed to Delete Files From Storage");
  }
};

export { uploadToStorage, deleteFromStorage };
