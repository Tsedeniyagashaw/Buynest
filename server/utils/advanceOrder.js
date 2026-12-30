const Order = require("../models/Order");

// Move the whole order forward once every item has reached that stage. Refunded items do not hold it back.
const advanceOrder = async (id) => {
  const every = (list) => ({ $not: { $elemMatch: { fulfillment: { $nin: list } } } });
  const some = (list) => ({ $elemMatch: { fulfillment: { $in: list } } });
  const move = (from, status, all, any) => Order.updateOne(
    { _id: id, status: { $in: from }, $and: [{ orderItems: every(all) }, { orderItems: some(any) }] }, { status });

  await move(["paid"], "shipped", ["shipped", "delivered", "refunded"], ["shipped", "delivered"]);
  await move(["paid", "shipped"], "delivered", ["delivered", "refunded"], ["delivered"]);
  await move(["paid", "shipped", "delivered"], "returned", ["refunded"], ["refunded"]);
};

module.exports = { advanceOrder };
