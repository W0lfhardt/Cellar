import { Component, Input } from "@angular/core";
import { CommonModule } from "@angular/common";
import type { Product, Batch, Order } from "./models";

/** Read-only dashboard; mutations stay in the application and its adapters. */
@Component({
  selector: "cellar-overview",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./overview.component.html",
})
export class OverviewComponent {
  @Input({ required: true }) products: Product[] = [];
  @Input({ required: true }) batches: Batch[] = [];
  @Input({ required: true }) orders: Order[] = [];
  @Input({ required: true }) admin = false;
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
}
