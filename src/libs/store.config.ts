/**
 * LaptopSeoul store settings shared by checkout and admin.
 *
 * Laptop prices are stored in USD (that is what the admin form takes).
 * Orders are charged in KRW: each unit price is converted with a fixed
 * rate and rounded to the nearest ₩1,000, so the frontend can show the
 * exact same figure. Keep KRW_PER_USD in step with the frontend's
 * VITE_KRW_PER_USD.
 */

const envNumber = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const KRW_PER_USD = envNumber(process.env.KRW_PER_USD, 1400);

/** Free delivery from this subtotal (KRW) and up. */
export const FREE_DELIVERY_FROM_KRW = envNumber(
  process.env.FREE_DELIVERY_FROM_KRW,
  500000,
);
export const DELIVERY_FEE_KRW = envNumber(process.env.DELIVERY_FEE_KRW, 5000);

export const ORDER_CURRENCY = "KRW";

export const usdToKrw = (usd: number): number =>
  Math.round((Number(usd) * KRW_PER_USD) / 1000) * 1000;

export const deliveryFeeKrw = (subtotalKrw: number, pickup: boolean): number =>
  pickup || subtotalKrw >= FREE_DELIVERY_FROM_KRW ? 0 : DELIVERY_FEE_KRW;

/** Seoul branches a customer may pick up from (ids match the frontend). */
export const PICKUP_BRANCHES = ["yongsan", "gangnam", "seongsu"];
