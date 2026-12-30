// Shared by the admin and seller dashboards.
const birr = (value) => `ETB ${Number(value).toLocaleString()}`;

function Tile({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5">
      <p className="text-sm font-medium text-gray-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-gray-900">{value}</p>
      <p className="mt-1 text-xs text-gray-500">{hint}</p>
    </div>
  );
}

function List({ title, empty, rows }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5">
      <h2 className="mb-3 text-base font-semibold text-gray-900">{title}</h2>
      {rows.length === 0 && <p className="text-sm text-gray-500">{empty}</p>}
      <ul className="divide-y divide-gray-100">
        {rows.map(([key, name, detail, value]) => (
          <li key={key} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-gray-900">{name}</p>
              {detail && <p className="text-xs text-gray-500">{detail}</p>}
            </div>
            <span className="shrink-0 text-sm font-semibold text-gray-900">{value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const productLists = (data) => [
  <List key="top" title="Best sellers (6 months)" empty="No sales yet"
    rows={data.topProducts.map((p) => [p.id, p.name, `${p.units} sold`, birr(p.sales)])} />,
  <List key="low" title={`Low stock (${data.lowStockCount})`} empty="Everything is well stocked"
    rows={data.lowStock.map((p) => [p._id, p.name, null, p.stock === 0 ? "Sold out" : `${p.stock} left`])} />,
];

export function SellerInsights({ data }) {
  return (
    <div className="mb-6 space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Tile label="Sales this month" value={birr(data.salesThisMonth)} hint={`${birr(data.sales)} in 6 months`} />
        <Tile label="Items sold" value={data.unitsSold} hint={`Across ${data.paidOrders} paid orders, 6 months`} />
        <Tile label="Average order" value={birr(data.paidOrders ? Math.round(data.sales / data.paidOrders) : 0)} hint="Your items only, 6 months" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{productLists(data)}</div>
    </div>
  );
}

export function AdminInsights({ data }) {
  const status = data.orderStatus;
  return (
    <div className="mt-6 space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Sales this month" value={birr(data.salesThisMonth)} hint={`${birr(data.sales)} in 6 months`} />
        <Tile label="Waiting to ship" value={status.paid} hint="Paid orders not fully shipped" />
        <Tile label="Unpaid orders" value={status.pending} hint={`${status.cancelled} cancelled in total`} />
        <Tile label="Refunds needed" value={data.refundsNeeded} hint="Orders with an extra payment" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <List title="Sales by month" empty="No sales yet"
          rows={data.monthly.map((m) => [m.month, new Date(`${m.month}-01`).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }), null, birr(m.sales)])} />
        <List title="Recent orders" empty="No orders yet"
          rows={data.recentOrders.map((o) => [o._id,
            [o.user?.firstName, o.user?.lastName].filter(Boolean).join(" ") || "Deleted user",
            `${o._id.slice(-8)} · ${o.status}`, birr(o.totalPrice)])} />
        {productLists(data)}
      </div>
    </div>
  );
}
