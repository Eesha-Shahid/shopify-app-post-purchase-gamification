import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { methodNotAllowed } from "app/utils/method-not-allowed.server";

export const loader = ({ request }: LoaderFunctionArgs) =>
  methodNotAllowed(request, ["POST"]);

export const action = async ({ request }: ActionFunctionArgs) => {
    const { payload, session, topic, shop, webhookId } = await authenticate.webhook(request);
    console.log(`Received ${topic} webhook for ${shop} (webhookId: ${webhookId})`);

    const current = payload.current as string[];
    if (session) {
        await db.session.update({   
            where: {
                id: session.id
            },
            data: {
                scope: current.toString(),
            },
        });
    }
    return new Response();
};
