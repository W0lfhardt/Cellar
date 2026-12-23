import { test } from "node:test";
import assert from "node:assert/strict";
import { DemoStore } from "./src/demo-store.ts";

test("confirmation reserves earliest expiring stock; cancellation releases it", () => {
  const store = new DemoStore();
  store.reset();
  store.receive({
    productId: 1,
    lotNumber: "EARLY",
    quantity: 5,
    receivedAt: "2026-01-01",
    expiresOn: "2027-01-01",
  });
  store.createOrder({ productId: 1, quantity: 8, customerReference: "Test" });
  const order = store.orders[0];
  store.transition(order, "confirm", "2026-12-01");
  const early = store.batches.find((b) => b.lotNumber === "EARLY");
  assert.ok(early);
  assert.equal(early.quantityReserved, 5);
  assert.equal(store.batches[0].quantityReserved, 3);
  store.transition(order, "cancel");
  assert.equal(early.availableQuantity, 5);
  assert.equal(store.batches[0].availableQuantity, 48);
  assert.equal(order.status, "CANCELLED");
});

test("insufficient stock leaves order and inventory unchanged", () => {
  const store = new DemoStore();
  store.reset();
  store.createOrder({ productId: 1, quantity: 999, customerReference: "Test" });
  assert.throws(
    () => store.transition(store.orders[0], "confirm"),
    /Insufficient/,
  );
  assert.equal(store.orders[0].status, "DRAFT");
  assert.equal(store.batches[0].quantityReserved, 0);
});
