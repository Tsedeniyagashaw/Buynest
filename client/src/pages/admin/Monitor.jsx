import ask from "../../utils/ask";
import API from "../../services/api";
import DataPage from "../../components/DataPage";
import { auth, birr, day } from "../../utils/format";

const button = "rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium";

export function AdminPayments() {
  return <DataPage key="payments" title="Payments" description="Chapa and demo payments, newest first (latest 500)." url="/admin/payments" columns={[
    ["Order", (r) => r._id.slice(-8)],
    ["Buyer", (r) => r.buyer],
    ["Amount", (r) => birr(r.total)],
    ["Status", (r) => <span className="capitalize">{r.status}</span>],
    ["Reference", (r) => r.reference || "—"],
    ["Date", (r) => day(r.date)],
    ["Refund", (r, reload) => r.refunds.length === 0 ? "—" : !r.refundFailed ? "Processing automatically" : (
      <button className={button} onClick={async () => (await ask(`Have you refunded ${r.refunds.join(", ")} in Chapa?`)) &&
        reload(API.put(`/admin/payments/${r._id}/refunded`, null, auth()))}>
        Needed: {r.refunds.join(", ")}. Mark done
      </button>
    )],
  ]} />;
}

export function AdminInventory() {
  return <DataPage key="inventory" title="Inventory" description="Stock across all sellers, lowest first." url="/admin/inventory" columns={[
    ["Product", (r) => r.name],
    ["Seller", (r) => r.seller],
    ["Category", (r) => r.category],
    ["Price", (r) => birr(r.price)],
    ["Stock", (r) => r.stock === 0 ? "Sold out" : r.stock],
  ]} />;
}

export function AdminReviews() {
  return <DataPage key="reviews" title="Reviews" description="What buyers are saying." url="/admin/reviews" columns={[
    ["Product", (r) => r.product],
    ["Buyer", (r) => r.buyer],
    ["Rating", (r) => `${r.rating} / 5`],
    ["Comment", (r) => r.comment],
    ["Date", (r) => day(r.date)],
    ["", (r, reload) => (
      <button className={button} onClick={async () => (await ask("Remove this review for good?")) &&
        reload(API.delete(`/admin/reviews/${r._id}`, auth()))}>Remove</button>
    )],
  ]} />;
}

export function AdminSubscribers() {
  return <DataPage key="subscribers" title="Subscribers" description="Newsletter sign-ups." url="/admin/subscribers"
    actions={(rows) => (
      <button className={button} onClick={() => navigator.clipboard.writeText(rows.map((r) => r.email).join(", "))}>Copy emails</button>
    )}
    columns={[["Email", (r) => r.email], ["Joined", (r) => day(r.createdAt)]]} />;
}
