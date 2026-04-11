import { Queue } from "bullmq";
import { redis } from "../redis.server";

export const emailQueue = new Queue("emails", { connection: redis });
export const noteQueue = new Queue("notes", { connection: redis });
export const cartQueue = new Queue("cart", { connection: redis });