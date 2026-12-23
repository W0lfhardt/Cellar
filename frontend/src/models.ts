/** Contracts shared by the UI and the Spring API adapter. */
export type Product = {
  id: number;
  name: string;
  type: string;
  description: string;
  volumeMl: number;
  price: number;
  active: boolean;
};
export type Batch = {
  id: number;
  productId: number;
  lotNumber: string;
  receivedQuantity: number;
  quantityOnHand: number;
  quantityReserved: number;
  availableQuantity: number;
  expiresOn: string | null;
};
export type Line = {
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  total: number;
};
export type Order = {
  id: number;
  orderNumber: string;
  customerReference: string;
  status: string;
  lines: Line[];
  total: number;
};
export type Auth = {
  accessToken: string;
  refreshToken: string;
  displayName: string;
  role: string;
};

export type NewProduct = Omit<Product, "id" | "active">;
export type ReceiveBatch = {
  productId: number;
  lotNumber: string;
  quantity: number;
  receivedAt: string;
  expiresOn: string | null;
};
export type NewOrder = {
  customerReference: string;
  productId: number;
  quantity: number;
};
export type OrderAction = "confirm" | "prepare" | "ship" | "cancel";
