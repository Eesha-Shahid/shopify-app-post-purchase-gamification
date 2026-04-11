import { IOrder } from "app/definitions/types";
import { redis } from "../redis.server";

const TTL = {
  order: 60 * 10,        // 10 mins
  customer: 60 * 30,     // 30 mins
};

export const cache = {
  async get<T>(key: string): Promise<T | null> {
    const data = await redis.get(key);
    return data ? (JSON.parse(data) as T) : null;
  },

  async set(key: string, value: unknown, ttlSeconds: number) {
    await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
  },

  async del(key: string) {
    await redis.del(key);
  },

  order: {
    key: (shop: string, orderID: number) => `order:${shop}:${orderID}`,

    async get(shop: string, orderID: number) {
      return cache.get<IOrder & { note: string }>(cache.order.key(shop, orderID));
    },
    async set(shop: string, orderID: number, order: IOrder & { note: string }) {
      return cache.set(cache.order.key(shop, orderID), order, TTL.order);
    },
    async del(shop: string, orderID: number) {
      return cache.del(cache.order.key(shop, orderID));
    },
  },
};