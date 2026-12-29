import toast from "react-hot-toast";
import { useEffect, useState } from "react";
import API from "../services/api";
import ReviewModal from "../components/ReviewModal";

function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showReviewModal, setShowReviewModal] = useState(false);

  const [provider, setProvider] = useState(null);
  const [busy, setBusy] = useState(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const token = localStorage.getItem("token");

        const res = await API.get("/orders", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        setOrders(res.data);
        setLoading(false);

        const headers = { Authorization: `Bearer ${token}` };
        const config = await API.get("/orders/payment-config", { headers });
        setProvider(config.data.provider);

        // Coming back from Chapa: ask whether any open checkout has been paid.
        const open = res.data.filter((o) => o.status === "pending" && o.paymentAttempts?.length);
        for (const order of open) {
          const { data } = await API.post(`/orders/${order._id}/check-payment`, null, { headers });
          setOrders((prev) => prev.map((o) => (o._id === order._id ? data.order : o)));
        }
      } catch (error) {
        console.log(error.response?.data);
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, []);

  const orderAction = async (orderId, action) => {
    setBusy(orderId);
    setNotice("");
    try {
      const { data } = await API.post(`/orders/${orderId}/${action}`, null, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      if (data.checkoutUrl) {
        setBusy(null);
        window.location.assign(data.checkoutUrl);
        return;
      }
      const updated = data.order || data;
      setOrders((prev) => prev.map((o) => (o._id === orderId ? updated : o)));
      if (action === "check-payment" && updated.status === "pending") {
        setNotice("No completed payment was found for this order yet.");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong");
    }
    setBusy(null);
  };

  if (loading) return <p className="p-10 text-center text-gray-500">Loading your orders…</p>;

  const dark = "rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white";
  const light = "rounded-lg border border-gray-300 px-4 py-2 text-sm";

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-4 text-2xl font-bold text-gray-900">Orders</h1>
      {notice && <p role="status" className="mb-4 rounded-lg bg-gray-100 px-4 py-2 text-sm">{notice}</p>}
      {orders.length === 0 && <p className="text-gray-500">No orders yet. Your orders will appear here.</p>}
      {orders.map((order) => (
        <article key={order._id} className="mb-4 rounded-2xl border border-gray-200 p-4">
          <div className="flex justify-between gap-3 text-sm">
            <span className="text-gray-500">Order {order._id.slice(-8)}</span>
            <span className="rounded-full bg-gray-100 px-3 py-0.5 font-medium capitalize">{order.status}</span>
          </div>
          <ul className="my-3 space-y-3">
            {order.orderItems.map((item) => (
              <li key={item.product} className="flex items-center gap-3">
                <img src={item.image || "/images.jfif"} alt="" className="h-14 w-14 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-gray-900">{item.name}</p>
                  <p className="text-sm text-gray-500">{item.quantity} × ETB {item.price}</p>
                  {item.fulfillment && <p className="text-xs capitalize text-gray-500">{item.fulfillment}</p>}
                </div>
                {(item.fulfillment || order.status) === "delivered" && (
                  <button className={light} onClick={() => { setSelectedProduct({ product: item.product, productName: item.name, orderId: order._id }); setShowReviewModal(true); }}>Review</button>
                )}
              </li>
            ))}
          </ul>
          {order.shippingAddress?.address && (
            <p className="mb-3 text-sm text-gray-500">
              Deliver to {order.shippingAddress.fullName}, {order.shippingAddress.address}, {order.shippingAddress.city} ({order.shippingAddress.phone})
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
            <span className="mr-auto font-bold">Total ETB {order.totalPrice}</span>
            {order.status === "pending" && (
              <>
                <button className={light} onClick={() => orderAction(order._id, "cancel")}>Cancel order</button>
                {provider === "chapa" && order.paymentAttempts?.length > 0 && (
                  <button className={light} disabled={busy === order._id} onClick={() => orderAction(order._id, "check-payment")}>Check payment</button>
                )}
                <button className={dark} disabled={!provider || busy === order._id} onClick={() => orderAction(order._id, "pay")}>
                  {provider === "chapa" ? "Pay with Chapa (test)" : "Pay now (demo)"}
                </button>
              </>
            )}
            {(order.status === "shipped" || order.orderItems.some((i) => i.fulfillment === "shipped")) && <button className={dark} onClick={() => orderAction(order._id, "confirm")}>Confirm delivery</button>}
          </div>
        </article>
      ))}
      {showReviewModal && (
        <ReviewModal product={selectedProduct.product} orderId={selectedProduct.orderId} onClose={() => setShowReviewModal(false)} onSuccess={() => window.location.reload()} />
      )}
    </div>
  );
}

export default Orders;
