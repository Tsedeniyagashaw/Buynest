import ask from "../utils/ask";
import toast from "react-hot-toast";
import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../context/AuthContext";
import API from "../services/api";
import DeliveryCode from "../components/DeliveryCode";
import OrderTracker from "../components/OrderTracker";
import ReviewModal from "../components/ReviewModal";
import ReportProblem from "../components/ReportProblem";
import { downloadReceipt } from "../utils/receipt";
import { Link } from "react-router-dom";

function Orders() {
  const { user } = useContext(AuthContext);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showReviewModal, setShowReviewModal] = useState(false);

  const [provider, setProvider] = useState(null);
  const [busy, setBusy] = useState(null);
  const [notice, setNotice] = useState("");
  const [paidOrder, setPaidOrder] = useState(null);
  const [waiting, setWaiting] = useState(null); // order being paid in another tab
  const [returns, setReturns] = useState(false);
  const [problem, setProblem] = useState(null);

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
        setReturns(config.data.returns);

        // Coming back from Chapa: ask whether any open checkout has been paid.
        const open = res.data.filter((o) => o.status === "pending" && o.paymentAttempts?.length);
        for (const order of open) {
          const { data } = await API.post(`/orders/${order._id}/check-payment`, null, { headers });
          setOrders((prev) => prev.map((o) => (o._id === order._id ? data.order : o)));
          if (data.order.status === "paid") setPaidOrder(data.order);
          if (data.paymentStatus === "PENDING") setWaiting(order._id);
        }
      } catch (error) {
        console.log(error.response?.data);
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, []);

  // While Chapa is open in another tab, check every 5 seconds (for up to 10 minutes).
  useEffect(() => {
    if (!waiting) return;
    let tries = 0;
    let stopped = false;
    const timer = setInterval(async () => {
      if (++tries > 120) return setWaiting(null);
      try {
        const { data } = await API.post(`/orders/${waiting}/check-payment`, null, {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        if (stopped || data.order.status !== "paid") return;
        stopped = true;
        setOrders((prev) => prev.map((o) => (o._id === waiting ? data.order : o)));
        setPaidOrder(data.order);
        setWaiting(null);
      } catch (error) {
        console.log(error.response?.data);
      }
    }, 5000);
    return () => { stopped = true; clearInterval(timer); };
  }, [waiting]);

  const orderAction = async (orderId, action) => {
    setBusy(orderId);
    setNotice("");
    // Opened right on the click, so the browser does not block it.
    const tab = action === "pay" && provider === "chapa" && window.location.protocol !== "https:" && !returns
      ? window.open("", "_blank") : null;
    try {
      const { data } = await API.post(`/orders/${orderId}/${action}`, null, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      if (data.checkoutUrl) {
        setBusy(null);
        if (tab) {
          tab.opener = null;
          tab.location.href = data.checkoutUrl;
          setWaiting(orderId);
          setNotice("Finish paying in the new tab. This page will update by itself.");
        } else {
          window.location.assign(data.checkoutUrl);
        }
        return;
      }
      tab?.close();
      const updated = data.order || data;
      if (updated.status === "paid") {
        setPaidOrder(updated);
        setWaiting(null);
      }
      setOrders((prev) => prev.map((o) => (o._id === orderId ? updated : o)));
      if (action === "check-payment" && updated.status === "pending") {
        setNotice("No completed payment was found for this order yet.");
      }
    } catch (error) {
      tab?.close();
      toast.error(error.response?.data?.message || "Something went wrong");
    }
    setBusy(null);
  };

  if (loading) return <p className="p-10 text-center text-gray-500">Loading your orders…</p>;

  const dark = "rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white";
  const light = "rounded-lg border border-gray-300 px-4 py-2 text-sm";

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-1 text-2xl font-bold text-gray-900">Orders</h1>
      <Link to="/returns" className="mb-4 inline-block text-sm underline">Returns and problems</Link>
      {notice && <p role="status" className="mb-4 rounded-lg bg-gray-100 px-4 py-2 text-sm">{notice}</p>}
      {orders.length === 0 && <p className="text-gray-500">No orders yet. Your orders will appear here.</p>}
      {orders.map((order) => (
        <article key={order._id} className="mb-4 rounded-2xl border border-gray-200 p-4">
          <div className="flex justify-between gap-3 text-sm">
            <span className="text-gray-500">Order {order._id.slice(-8)}</span>
            <span className="rounded-full bg-gray-100 px-3 py-0.5 font-medium capitalize">{order.status}</span>
          </div>
          <OrderTracker order={order} />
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
                {["shipped", "delivered"].includes(item.fulfillment || order.status) && (
                  <button className="text-sm underline" onClick={() => setProblem({ order, item })}>Problem?</button>
                )}
              </li>
            ))}
          </ul>
          {order.shippingAddress?.address && (
            <p className="mb-3 text-sm text-gray-500">
              Deliver to {order.shippingAddress.fullName}, {order.shippingAddress.address}, {order.shippingAddress.city} ({order.shippingAddress.phone})
            </p>
          )}
          <DeliveryCode large order={order} label="Give this code to the deliverer when your parcel arrives" />
          <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
            <span className="mr-auto font-bold">Total ETB {order.totalPrice}{order.deliveryFee > 0 && <small className="block font-normal text-gray-500">includes ETB {order.deliveryFee} delivery</small>}{order.discount > 0 && <small className="block font-normal text-gray-500">saved ETB {order.discount} with {order.couponCode}</small>}</span>
            {order.paidAt && (
              <button className={light} onClick={() => downloadReceipt(order, user).catch(() => toast.error("Could not create the receipt"))}>Receipt</button>
            )}
            {order.status === "pending" && (
              <>
                <button className={light} onClick={async () => (await ask("Cancel this order?", { confirmLabel: "Cancel order", danger: true })) && orderAction(order._id, "cancel")}>Cancel order</button>
                {provider === "chapa" && order.paymentAttempts?.length > 0 && (
                  <button className={light} disabled={busy === order._id} onClick={() => orderAction(order._id, "check-payment")}>Check payment</button>
                )}
                <button className={dark} disabled={!provider || busy === order._id} onClick={() => orderAction(order._id, "pay")}>
                  {provider === "chapa" ? "Pay with Chapa (test)" : "Pay now (demo)"}
                </button>
              </>
            )}
            {order.status === "paid" && !order.orderItems.some((i) => i.fulfillment) && (
              <button className={light} disabled={busy === order._id} onClick={async () => (await ask("Cancel this order and get a refund?", { confirmLabel: "Cancel order" })) && orderAction(order._id, "cancel")}>Cancel and refund</button>
            )}
            {order.status === "cancelled" && order.extraPayments?.length > 0 && (
              <span className="text-sm text-gray-500">
                {order.extraPayments.every((ref) => order.refundedPayments?.includes(ref)) ? "Refunded" : "Refund in progress"}
              </span>
            )}
            {(order.status === "shipped" || order.orderItems.some((i) => i.fulfillment === "shipped")) && <button className={dark} onClick={() => orderAction(order._id, "confirm")}>Confirm delivery</button>}
          </div>
        </article>
      ))}
      {paidOrder && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="paid-title" className="w-full max-w-sm rounded-xl bg-white p-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-green-600 text-2xl text-white">✓</div>
            <h2 id="paid-title" className="text-xl font-bold text-gray-900">Payment successful</h2>
            <p className="mt-2 text-sm text-gray-600">Order {paidOrder._id.slice(-8)} · ETB {paidOrder.totalPrice}</p>
            <button autoFocus className={`${dark} mt-5 w-full`} onClick={() => { setPaidOrder(null); setNotice(""); }}>Done</button>
          </div>
        </div>
      )}
      {problem && <ReportProblem {...problem} onClose={() => setProblem(null)} />}
      {showReviewModal && (
        <ReviewModal product={selectedProduct.product} orderId={selectedProduct.orderId} onClose={() => setShowReviewModal(false)} onSuccess={() => window.location.reload()} />
      )}
    </div>
  );
}

export default Orders;
