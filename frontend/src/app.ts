import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
type Product = {
  id: number;
  name: string;
  type: string;
  description: string;
  volumeMl: number;
  price: number;
  active: boolean;
};
type Batch = {
  id: number;
  productId: number;
  lotNumber: string;
  receivedQuantity: number;
  quantityOnHand: number;
  quantityReserved: number;
  availableQuantity: number;
  expiresOn: string | null;
};
type Line = {
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  total: number;
};
type Order = {
  id: number;
  orderNumber: string;
  customerReference: string;
  status: string;
  lines: Line[];
  total: number;
};
type Auth = {
  accessToken: string;
  refreshToken: string;
  displayName: string;
  role: string;
};
const sample: Product[] = [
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
@Component({
  selector: "app-root",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./app.html",
})
export class App implements OnInit {
  private readonly changeDetector = inject(ChangeDetectorRef);
  demo =
    location.hostname.endsWith(".github.io") ||
    new URLSearchParams(location.search).get("demo") === "1";
  auth: Auth | null = null;
  email = "";
  password = "";
  error = "";
  notice = "";
  busy = false;
  view = "Overview";
  products: Product[] = [];
  batches: Batch[] = [];
  orders: Order[] = [];
  nextId = 100;
  allocations = new Map<number, { batchId: number; quantity: number }[]>();
  product = {
    name: "",
    type: "MEAD",
    description: "",
    volumeMl: 750,
    price: 16,
  };
  batch = { productId: 0, lotNumber: "", quantity: 24, expiresOn: "" };
  order = { customerReference: "", productId: 0, quantity: 1 };
  get admin() {
    return this.demo || this.auth?.role === "ADMIN";
  }
  get available() {
    return this.batches.reduce((a, b) => a + b.availableQuantity, 0);
  }
  get reserved() {
    return this.batches.reduce((a, b) => a + b.quantityReserved, 0);
  }
  get activeOrders() {
    return this.orders.filter(
      (o) => !["SHIPPED", "CANCELLED"].includes(o.status),
    ).length;
  }
  get name() {
    return this.demo ? "Demo workspace" : (this.auth?.displayName ?? "");
  }
  async ngOnInit() {
    if (this.demo) this.resetDemo();
  }
  resetDemo() {
    this.products = sample.map((p) => ({ ...p }));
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
    this.batch.productId = 1;
    this.order.productId = 1;
    this.error = "";
    this.notice = "Demo reset.";
  }
  async request<T>(url: string, method = "GET", body?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (this.auth) headers["Authorization"] = "Bearer " + this.auth.accessToken;
    const r = await fetch("/api" + url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!r.ok) {
      const e = await r.json().catch(() => ({}));
      if (r.status === 401) this.auth = null;
      throw new Error(
        e.detail || e.message || "Request failed (" + r.status + ").",
      );
    }
    return (r.status === 204 ? undefined : await r.json()) as T;
  }
  async perform(action: () => void | Promise<void>) {
    if (this.busy) return;
    this.busy = true;
    this.error = "";
    this.notice = "";
    try {
      await action();
    } catch (e) {
      this.error = e instanceof Error ? e.message : "Unexpected error";
    } finally {
      this.busy = false;
      this.changeDetector.markForCheck();
    }
  }
  async login() {
    await this.perform(async () => {
      this.auth = await this.request<Auth>("/auth/login", "POST", {
        email: this.email,
        password: this.password,
      });
      this.password = "";
      await this.refresh();
    });
  }
  async logout() {
    await this.perform(async () => {
      try {
        if (this.auth)
          await this.request("/auth/logout", "POST", {
            refreshToken: this.auth.refreshToken,
          });
      } finally {
        this.auth = null;
        this.products = [];
        this.batches = [];
        this.orders = [];
        this.view = "Overview";
      }
    });
  }
  async refresh() {
    if (this.demo) return;
    this.products = await this.request<Product[]>("/catalog/products");
    if (this.admin) {
      this.orders = await this.request<Order[]>("/orders");
      this.batches = (
        await Promise.all(
          this.products.map((p) =>
            this.request<Batch[]>("/inventory/products/" + p.id + "/batches"),
          ),
        )
      ).flat();
    } else {
      this.batches = [];
      this.orders = [];
    }
    if (!this.products.some((p) => p.id === this.batch.productId))
      this.batch.productId = this.products[0]?.id ?? 0;
    if (!this.products.some((p) => p.id === this.order.productId))
      this.order.productId = this.products[0]?.id ?? 0;
  }
  productName(id: number) {
    return this.products.find((p) => p.id === id)?.name ?? "Unknown product";
  }
  async addProduct() {
    await this.perform(async () => {
      if (
        !this.product.name.trim() ||
        !Number.isInteger(this.product.volumeMl) ||
        this.product.volumeMl < 1 ||
        this.product.price === null ||
        !Number.isFinite(this.product.price) ||
        this.product.price < 0
      )
        throw new Error("Enter a valid product.");
      if (this.demo) {
        if (
          this.products.some(
            (p) =>
              p.name.toLowerCase() === this.product.name.trim().toLowerCase(),
          )
        )
          throw new Error("Product already exists.");
        this.products.push({
          ...this.product,
          id: this.nextId++,
          active: true,
        });
      } else {
        await this.request("/catalog/products", "POST", this.product);
        await this.refresh();
      }
      this.product = {
        name: "",
        type: "MEAD",
        description: "",
        volumeMl: 750,
        price: 16,
      };
      this.notice = "Product added.";
    });
  }
  async receive() {
    await this.perform(async () => {
      if (
        !this.batch.productId ||
        !this.batch.lotNumber.trim() ||
        !Number.isInteger(this.batch.quantity) ||
        this.batch.quantity < 1
      )
        throw new Error("Enter a lot number and positive whole quantity.");
      const input = {
        ...this.batch,
        receivedAt: new Date().toISOString(),
        expiresOn: this.batch.expiresOn || null,
      };
      if (this.demo) {
        if (
          this.batches.some(
            (b) =>
              b.productId === input.productId &&
              b.lotNumber === input.lotNumber,
          )
        )
          throw new Error("Lot already exists.");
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
      } else {
        await this.request("/inventory/batches", "POST", input);
        await this.refresh();
      }
      this.batch.lotNumber = "";
      this.notice = "Batch received.";
    });
  }
  async createOrder() {
    await this.perform(async () => {
      const p = this.products.find((p) => p.id === this.order.productId);
      if (
        !p ||
        !Number.isInteger(this.order.quantity) ||
        this.order.quantity < 1
      )
        throw new Error(
          "Select a product and enter a positive whole quantity.",
        );
      if (this.demo) {
        const q = this.order.quantity;
        this.orders.unshift({
          id: this.nextId++,
          orderNumber:
            "DEMO-" + String(this.orders.length + 1).padStart(3, "0"),
          customerReference: this.order.customerReference,
          status: "DRAFT",
          lines: [
            {
              productId: p.id,
              productName: p.name,
              quantity: q,
              unitPrice: p.price,
              total: p.price * q,
            },
          ],
          total: p.price * q,
        });
      } else {
        await this.request("/orders", "POST", {
          customerReference: this.order.customerReference,
          lines: [{ productId: p.id, quantity: this.order.quantity }],
        });
        await this.refresh();
      }
      this.order.customerReference = "";
      this.order.quantity = 1;
      this.notice = "Draft order created.";
    });
  }
  actions(o: Order) {
    return o.status === "DRAFT"
      ? ["confirm", "cancel"]
      : o.status === "CONFIRMED"
        ? ["prepare", "cancel"]
        : o.status === "PREPARING"
          ? ["ship", "cancel"]
          : [];
  }
  async transition(o: Order, action: string) {
    await this.perform(async () => {
      if (!this.actions(o).includes(action))
        throw new Error("Invalid transition.");
      if (this.demo) {
        if (action === "confirm") {
          const l = o.lines[0];
          let left = l.quantity;
          const candidates = this.batches
            .filter(
              (b) =>
                b.productId === l.productId &&
                (!b.expiresOn ||
                  b.expiresOn >= new Date().toISOString().slice(0, 10)),
            )
            .sort(
              (a, b) =>
                (a.expiresOn ?? "9999").localeCompare(b.expiresOn ?? "9999") ||
                a.id - b.id,
            );
          if (candidates.reduce((n, b) => n + b.availableQuantity, 0) < left)
            throw new Error("Insufficient available stock.");
          const allocations: { batchId: number; quantity: number }[] = [];
          for (const b of candidates) {
            const q = Math.min(left, b.availableQuantity);
            if (q) {
              b.availableQuantity -= q;
              b.quantityReserved += q;
              left -= q;
              allocations.push({ batchId: b.id, quantity: q });
            }
            if (!left) break;
          }
          this.allocations.set(o.id, allocations);
          o.status = "CONFIRMED";
        } else if (action === "prepare") o.status = "PREPARING";
        else {
          for (const a of this.allocations.get(o.id) ?? []) {
            const b = this.batches.find((b) => b.id === a.batchId)!;
            b.quantityReserved -= a.quantity;
            if (action === "ship") b.quantityOnHand -= a.quantity;
            else b.availableQuantity += a.quantity;
          }
          this.allocations.delete(o.id);
          o.status = action === "ship" ? "SHIPPED" : "CANCELLED";
        }
      } else {
        await this.request("/orders/" + o.id + "/" + action, "POST");
        await this.refresh();
      }
      this.notice = "Order updated.";
    });
  }
}
