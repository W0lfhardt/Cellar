import type {
  Product,
  Batch,
  Order,
  NewProduct,
  ReceiveBatch,
  NewOrder,
  OrderAction,
} from "./models";
const SAMPLE: Product[] = [
  {
    id: 1,
    name: "Wildflower Mead",
    type: "MEAD",
    description: "Floral honey · dry finish",
    volumeMl: 750,
    price: 16,
    active: true,
  },
  {
    id: 2,
    name: "Amber Ale",
    type: "BEER",
    description: "Toasted malt · gentle hops",
    volumeMl: 330,
    price: 4.5,
    active: true,
  },
  {
    id: 3,
    name: "Forest Mead",
    type: "MEAD",
    description: "Dark honey · rich character",
    volumeMl: 750,
    price: 18,
    active: true,
  },
];

/** The demo is deliberately ephemeral. This store models a single-line order, not the production backend. */
export class DemoStore {
  products: Product[] = [];
  batches: Batch[] = [];
  orders: Order[] = [];
  private nextId = 100;
  private allocations = new Map<
    number,
    { batchId: number; quantity: number }[]
  >();

  reset() {
    this.products = SAMPLE.map((p) => ({ ...p }));
    this.batches = this.products.map((p, i) => ({
      id: i + 1,
      productId: p.id,
      lotNumber: "DEMO-0" + (i + 1),
      receivedQuantity: [48, 96, 24][i],
      quantityOnHand: [48, 96, 24][i],
      quantityReserved: 0,
      availableQuantity: [48, 96, 24][i],
      expiresOn: null,
    }));
    this.orders = [];
    this.allocations.clear();
    this.nextId = 100;
  }

  addProduct(input: NewProduct) {
    if (
      this.products.some(
        (p) => p.name.toLowerCase() === input.name.trim().toLowerCase(),
      )
    ) {
      throw new Error("Product already exists.");
    }
    this.products.push({ ...input, id: this.nextId++, active: true });
  }

  receive(input: ReceiveBatch) {
    if (
      this.batches.some(
        (b) =>
          b.productId === input.productId && b.lotNumber === input.lotNumber,
      )
    ) {
      throw new Error("Lot already exists.");
    }
    this.batches.push({
      id: this.nextId++,
      productId: input.productId,
      lotNumber: input.lotNumber,
      receivedQuantity: input.quantity,
      quantityOnHand: input.quantity,
      quantityReserved: 0,
      availableQuantity: input.quantity,
      expiresOn: input.expiresOn,
    });
  }

  createOrder(input: NewOrder) {
    const product = this.products.find((p) => p.id === input.productId);
    if (!product || !Number.isInteger(input.quantity) || input.quantity < 1) {
      throw new Error("Select a product and enter a positive whole quantity.");
    }
    const total = product.price * input.quantity;
    this.orders.unshift({
      id: this.nextId++,
      orderNumber: "DEMO-" + String(this.orders.length + 1).padStart(3, "0"),
      customerReference: input.customerReference,
      status: "DRAFT",
      lines: [
        {
          productId: product.id,
          productName: product.name,
          quantity: input.quantity,
          unitPrice: product.price,
          total,
        },
      ],
      total,
    });
  }

  /** Preflight stock makes confirmation atomic across multiple batches; consume earliest expiry first. */
  transition(
    order: Order,
    action: OrderAction,
    today = new Date().toISOString().slice(0, 10),
  ) {
    if (!orderActions(order).includes(action))
      throw new Error("Invalid transition.");
    if (action === "confirm") {
      const line = order.lines[0];
      let left = line.quantity;
      const candidates = this.batches
        .filter(
          (b) =>
            b.productId === line.productId &&
            (!b.expiresOn || b.expiresOn >= today),
        )
        .sort(
          (a, b) =>
            (a.expiresOn ?? "9999").localeCompare(b.expiresOn ?? "9999") ||
            a.id - b.id,
        );
      if (candidates.reduce((n, b) => n + b.availableQuantity, 0) < left)
        throw new Error("Insufficient available stock.");
      const allocations: { batchId: number; quantity: number }[] = [];
      for (const batch of candidates) {
        const quantity = Math.min(left, batch.availableQuantity);
        if (quantity) {
          batch.availableQuantity -= quantity;
          batch.quantityReserved += quantity;
          left -= quantity;
          allocations.push({ batchId: batch.id, quantity });
        }
        if (!left) break;
      }
      this.allocations.set(order.id, allocations);
      order.status = "CONFIRMED";
    } else if (action === "prepare") {
      order.status = "PREPARING";
    } else {
      // Cancellation releases reservations; shipment removes physical stock.
      for (const allocation of this.allocations.get(order.id) ?? []) {
        const batch = this.batches.find((b) => b.id === allocation.batchId);
        if (!batch) throw new Error("Reservation refers to an unknown batch.");
        batch.quantityReserved -= allocation.quantity;
        if (action === "ship") batch.quantityOnHand -= allocation.quantity;
        else batch.availableQuantity += allocation.quantity;
      }
      this.allocations.delete(order.id);
      order.status = action === "ship" ? "SHIPPED" : "CANCELLED";
    }
  }
}

export function orderActions(order: Order): OrderAction[] {
  switch (order.status) {
    case "DRAFT":
      return ["confirm", "cancel"];
    case "CONFIRMED":
      return ["prepare", "cancel"];
    case "PREPARING":
      return ["ship", "cancel"];
    default:
      return [];
  }
}
