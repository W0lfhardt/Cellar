import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import type { Product, Batch, Order, Auth, OrderAction } from "./models";
import { DemoStore, orderActions } from "./demo-store";
import { CellarApi, ApiError } from "./api-client";
import { OverviewComponent } from "./overview.component";
@Component({
  selector: "app-root",
  standalone: true,
  imports: [CommonModule, FormsModule, OverviewComponent],
  templateUrl: "./app.html",
})
export class App implements OnInit {
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly api = inject(CellarApi);
  private readonly demoStore = new DemoStore();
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
  get name() {
    return this.demo ? "Demo workspace" : (this.auth?.displayName ?? "");
  }
  ngOnInit() {
    if (this.demo) this.resetDemo(false);
  }

  resetDemo(showNotice = true) {
    this.demoStore.reset();
    this.products = this.demoStore.products;
    this.batches = this.demoStore.batches;
    this.orders = this.demoStore.orders;
    this.batch.productId = 1;
    this.order.productId = 1;
    this.error = "";
    this.notice = showNotice ? "Demo reset." : "";
  }

  private async request<T>(
    path: string,
    method = "GET",
    body?: unknown,
  ): Promise<T> {
    try {
      return await this.api.request<T>(
        path,
        method,
        body,
        this.auth?.accessToken,
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        this.auth = null;
        this.products = [];
        this.batches = [];
        this.orders = [];
        this.view = "Overview";
      }
      throw error;
    }
  }

  /** Serializes mutations and refreshes the view after asynchronous work. */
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
        this.demoStore.addProduct(this.product);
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
        this.demoStore.receive(input);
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
        this.demoStore.createOrder(this.order);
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
    return orderActions(o);
  }
  async transition(o: Order, action: OrderAction) {
    await this.perform(async () => {
      if (!this.actions(o).includes(action))
        throw new Error("Invalid transition.");
      if (this.demo) {
        this.demoStore.transition(o, action);
      } else {
        await this.request("/orders/" + o.id + "/" + action, "POST");
        await this.refresh();
      }
      this.notice = "Order updated.";
    });
  }
}
