import Errors, { HttpCode, Message } from "@/libs/Errors";
import {
  LaptopBrand,
  LaptopCategory,
  LaptopCondition,
  LaptopRam,
  LaptopStatus,
  LaptopStorage,
} from "@/libs/enums/item.enum";
import { LaptopInput } from "@/libs/types/item";

export const MAX_LAPTOP_IMAGES = 5;

const bad = (): never => {
  throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
};

const text = (value: unknown, max: number, required = true): string => {
  const out = typeof value === "string" ? value.trim() : "";
  if ((required && !out) || out.length > max) bad();
  return out;
};

const number = (value: unknown, min: number, max: number, integer = false): number => {
  const out = Number(value);
  if (!Number.isFinite(out) || out < min || out > max || (integer && !Number.isInteger(out))) bad();
  return out;
};

const oneOf = <T>(value: unknown, allowed: readonly T[]): T => {
  const found = allowed.find((option) => String(option) === String(value));
  if (found === undefined) bad();
  return found as T;
};

const numericEnum = (e: object) => Object.values(e).filter((v): v is number => typeof v === "number");

export const isLaptopStatus = (value: unknown): value is LaptopStatus =>
  Object.values(LaptopStatus).includes(value as LaptopStatus);

/** Checks and normalises the admin's laptop form (everything except photos and views). */
export function parseLaptopForm(body: Record<string, unknown>): Omit<LaptopInput, "laptopImages" | "laptopViews"> {
  return {
    laptopName: text(body.laptopName, 120),
    laptopBrand: oneOf(body.laptopBrand, Object.values(LaptopBrand)),
    laptopCategory: oneOf(body.laptopCategory, Object.values(LaptopCategory)),
    laptopCondition: oneOf(body.laptopCondition, Object.values(LaptopCondition)),
    laptopStatus: oneOf(body.laptopStatus ?? LaptopStatus.PAUSE, Object.values(LaptopStatus)),
    laptopPrice: number(body.laptopPrice, 1, 100000),
    laptopLeftCount: number(body.laptopLeftCount, 0, 9999, true),
    laptopRam: oneOf(Number(body.laptopRam), numericEnum(LaptopRam)) as LaptopRam,
    laptopStorage: oneOf(Number(body.laptopStorage), numericEnum(LaptopStorage)) as LaptopStorage,
    laptopCpu: text(body.laptopCpu, 120),
    laptopGpu: text(body.laptopGpu, 120, false),
    laptopDisplaySize: number(body.laptopDisplaySize, 10, 20),
    laptopDesc: text(body.laptopDesc, 3000, false),
  };
}
