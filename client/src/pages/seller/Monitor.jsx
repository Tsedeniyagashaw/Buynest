import API from "../../services/api";
import DataPage from "../../components/DataPage";
import { auth, birr, day } from "../../utils/format";

export function SellerPayments() {
  return <DataPage key="payments" title="Payments" description="Paid orders and your share of each." url="/seller/payments" columns={[
    ["Order", (r) => r._id.slice(-8)],
    ["Buyer", (r) => r.buyer],
    ["Items", (r) => r.items],
    ["Your amount", (r) => birr(r.total)],
    ["Status", (r) => <span className="capitalize">{r.status}</span>],
    ["Paid", (r) => day(r.date)],
  ]} />;
}

export function SellerInventory() {
  return <DataPage key="inventory" title="Inventory" description="Change a number and press Save to restock." url="/products/my-products" columns={[
    ["Product", (r) => r.name],
    ["Price", (r) => birr(r.price)],
    ["Stock", (r, reload) => (
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        reload(API.put(`/products/${r._id}`, { stock: Number(e.target.stock.value) }, auth()));
      }}>
        <input key={r.stock} name="stock" type="number" min="0" step="1" required defaultValue={r.stock}
          aria-label={`Stock of ${r.name}`} className="w-24 rounded-lg border border-gray-300 px-2 py-1" />
        <button className="rounded-lg border border-gray-300 px-3 py-1 text-xs font-medium">Save</button>
      </form>
    )],
  ]} />;
}

export function SellerReviews() {
  return <DataPage key="reviews" title="Reviews" description="Reviews of your products." url="/seller/reviews" columns={[
    ["Product", (r) => r.product],
    ["Buyer", (r) => r.buyer],
    ["Rating", (r) => `${r.rating} / 5`],
    ["Comment", (r) => r.comment],
    ["Date", (r) => day(r.date)],
  ]} />;
}
