export enum OrderStatus {
  PAUSE = "PAUSE",
  PROCESS = "PROCESS",
  FINISH = "FINISH",
  DELETE = "DELETE",
}

export enum PaymentMethod {
  BANK_TRANSFER = "BANK_TRANSFER",
  TOSS_DIRECT = "TOSS_DIRECT",
  STORE_PICKUP = "STORE_PICKUP",
}

export enum FulfillmentType {
  DELIVERY = "DELIVERY",
  PICKUP = "PICKUP",
}

export enum PaymentStatus {
  AWAITING_DEPOSIT = "AWAITING_DEPOSIT",
  PAY_AT_STORE = "PAY_AT_STORE",
  PAID = "PAID",
  CANCELLED = "CANCELLED",
}
