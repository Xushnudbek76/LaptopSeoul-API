import {
  FulfillmentType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "../enums/order.enum";

export interface OrderItem {
  _id: string;
  itemQuantity: number;
  itemPrice: number;
  orderId: string;
  itemId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderStatusEvent {
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  actor: "customer" | "admin";
  at: Date;
}

/** Admin order list filters (all optional). */
export interface AdminOrderInquiry {
  q?: string;
  view?: string;
  page?: number;
}

export interface Order {
  _id: string;
  orderCode: string;
  orderTotal: number;
  orderCurrency?: "KRW" | "USD";
  orderDelivery: number;
  orderStatus: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  fulfillmentType: FulfillmentType;
  pickupBranch?: string;
  pickupSchedule?: string;
  customerName?: string;
  customerPhone?: string;
  shippingAddress?: string;
  depositorName?: string;
  cashReceiptPhone?: string;
  orderNote?: string;
  memberId: string;
  statusHistory?: OrderStatusEvent[];
  createdAt: Date;
  updatedAt: Date;
  // from aggregation
  orderItems: OrderItem[];
  itemData?: any[];
  memberData?: any;
}

export interface OrderItemInput {
  itemQuantity: number;
  itemPrice: number;
  itemId: string;
  orderId?: string;
}

export interface CreateOrderInput {
  items: OrderItemInput[];
  paymentMethod?: PaymentMethod;
  fulfillmentType?: FulfillmentType;
  pickupBranch?: string;
  pickupSchedule?: string;
  customerName?: string;
  customerPhone?: string;
  shippingAddress?: string;
  depositorName?: string;
  cashReceiptPhone?: string;
  orderNote?: string;
}

export interface OrderInquiry {
  page: number;
  limit: number;
  orderStatus: OrderStatus;
}

export interface OrderUpdateInput {
  orderId: string;
  orderStatus: OrderStatus;
}

export interface AdminOrderUpdateInput {
  orderId: string;
  orderStatus?: OrderStatus;
  paymentStatus?: PaymentStatus;
}
