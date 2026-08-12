import { Queue } from "bullmq";
import { redis } from "./client";

export const emailQueue = new Queue("emails", { connection: redis });
export const noteQueue = new Queue("notes", { connection: redis });
export const cartQueue = new Queue("cart", { connection: redis });
export const orderQueue = new Queue("orders", { connection: redis });
export const orderStatusQueue = new Queue("order-status", { connection: redis });