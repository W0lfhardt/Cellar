import { test } from "node:test";
import assert from "node:assert/strict";
import { DemoStore, orderActions } from "./src/demo-store.ts";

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

test("addProduct rejects duplicate names case-insensitively", () => {
  const store = new DemoStore();
  store.reset();
  assert.throws(
    () =>
      store.addProduct({
        name: "  wildflower MEAD ",
        type: "MEAD",
        description: "Duplicate",
        volumeMl: 750,
        price: 10,
      }),
    /already exists/,
  );
  store.addProduct({
    name: "Smoked Porter",
    type: "BEER",
    description: "Dark and smoky",
    volumeMl: 330,
    price: 5,
  });
  const added = store.products.at(-1);
  assert.ok(added);
  assert.equal(added.name, "Smoked Porter");
  assert.equal(added.active, true);
});

test("receive rejects a duplicate lot for the same product only", () => {
  const store = new DemoStore();
  store.reset();
  assert.throws(
    () =>
      store.receive({
        productId: 1,
        lotNumber: "DEMO-01",
        quantity: 5,
        receivedAt: "2026-01-01",
        expiresOn: null,
      }),
    /already exists/,
  );
  store.receive({
    productId: 2,
    lotNumber: "DEMO-01",
    quantity: 5,
    receivedAt: "2026-01-01",
    expiresOn: null,
  });
  assert.equal(
    store.batches.filter((b) => b.lotNumber === "DEMO-01").length,
    2,
  );
});

test("createOrder validates input and snapshots name, price and total", () => {
  const store = new DemoStore();
  store.reset();
  assert.throws(
    () =>
      store.createOrder({
        productId: 999,
        quantity: 1,
        customerReference: "X",
      }),
    /positive whole quantity/,
  );
  assert.throws(
    () =>
      store.createOrder({ productId: 1, quantity: 0, customerReference: "X" }),
    /positive whole quantity/,
  );
  assert.throws(
    () =>
      store.createOrder({
        productId: 1,
        quantity: 1.5,
        customerReference: "X",
      }),
    /positive whole quantity/,
  );
  store.createOrder({ productId: 2, quantity: 3, customerReference: "Bar" });
  const order = store.orders[0];
  assert.equal(order.orderNumber, "DEMO-001");
  assert.equal(order.status, "DRAFT");
  assert.equal(order.lines[0].productName, "Amber Ale");
  assert.equal(order.lines[0].unitPrice, 4.5);
  assert.equal(order.total, 13.5);
});

test("shipment consumes physical stock and closes the lifecycle", () => {
  const store = new DemoStore();
  store.reset();
  store.createOrder({ productId: 1, quantity: 10, customerReference: "Ship" });
  const order = store.orders[0];
  store.transition(order, "confirm", "2026-12-01");
  store.transition(order, "prepare");
  store.transition(order, "ship");
  const batch = store.batches[0];
  assert.equal(order.status, "SHIPPED");
  assert.equal(batch.quantityOnHand, 38);
  assert.equal(batch.quantityReserved, 0);
  assert.equal(batch.availableQuantity, 38);
  assert.deepEqual(orderActions(order), []);
});

test("invalid transitions are rejected without changing the order", () => {
  const store = new DemoStore();
  store.reset();
  store.createOrder({ productId: 1, quantity: 1, customerReference: "Nope" });
  const order = store.orders[0];
  assert.throws(() => store.transition(order, "ship"), /Invalid transition/);
  assert.throws(() => store.transition(order, "prepare"), /Invalid transition/);
  assert.equal(order.status, "DRAFT");
  store.transition(order, "cancel");
  assert.throws(() => store.transition(order, "confirm"), /Invalid transition/);
  assert.equal(order.status, "CANCELLED");
});

test("expired batches are excluded from FEFO allocation", () => {
  const store = new DemoStore();
  store.reset();
  store.receive({
    productId: 1,
    lotNumber: "OLD",
    quantity: 10,
    receivedAt: "2020-01-01",
    expiresOn: "2020-06-01",
  });
  store.createOrder({
    productId: 1,
    quantity: 50,
    customerReference: "Too much",
  });
  assert.throws(
    () => store.transition(store.orders[0], "confirm", "2026-12-01"),
    /Insufficient/,
  );
  store.createOrder({ productId: 1, quantity: 48, customerReference: "Exact" });
  const order = store.orders[0];
  store.transition(order, "confirm", "2026-12-01");
  const expired = store.batches.find((b) => b.lotNumber === "OLD");
  assert.ok(expired);
  assert.equal(expired.quantityReserved, 0);
  assert.equal(store.batches[0].quantityReserved, 48);
});

test("orderActions follows the documented lifecycle", () => {
  const store = new DemoStore();
  store.reset();
  store.createOrder({ productId: 1, quantity: 1, customerReference: "Flow" });
  const order = store.orders[0];
  assert.deepEqual(orderActions(order), ["confirm", "cancel"]);
  store.transition(order, "confirm", "2026-12-01");
  assert.deepEqual(orderActions(order), ["prepare", "cancel"]);
  store.transition(order, "prepare");
  assert.deepEqual(orderActions(order), ["ship", "cancel"]);
});
