import ask from "../utils/ask";
import toast from "react-hot-toast";
import { useEffect, useState } from "react";
import API from "../services/api";
import { Link, useNavigate } from "react-router-dom";
import prod from "/public/macbook-air-m1-838.jpg";

function Cart() {
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const [address, setAddress] = useState({ fullName: "", phone: "", city: "Addis Ababa", subcity: localStorage.getItem("zone") || "", address: "" });
  const [placing, setPlacing] = useState(false);
  const [saved, setSaved] = useState([]);
  const [selected, setSelected] = useState("");
  const [remember, setRemember] = useState(false);
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState(null);

  const applyCode = async () => {
    try {
      const { data } = await API.post("/coupons/preview", { code }, auth());
      setApplied(data);
    } catch (error) {
      setApplied(null);
      toast.error(error.response?.data?.message || "Could not apply the coupon");
    }
  };
  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });

  const fill = ({ _id, fullName, phone, city, subcity, address }) => {
    setSelected(_id);
    setAddress({ fullName, phone, city, subcity, address });
  };

  // Fill the form with the default saved address.
  useEffect(() => {
    API.get("/addresses", auth())
      .then(({ data }) => {
        setSaved(data);
        const preferred = data.find((a) => a.isDefault);
        if (preferred) fill(preferred);
      })
      .catch(() => {});
  }, []);

  const changeSaved = async (request) => {
    try {
      const { data } = await request;
      setSaved(data);
      return data;
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update your addresses");
    }
  };

  // Start with the name and phone from the profile.
  useEffect(() => {
    API.get("/auth/profile", { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then(({ data }) => setAddress((a) => ({
        ...a,
        fullName: a.fullName || [data.firstName, data.lastName].filter(Boolean).join(" "),
        phone: a.phone || data.phoneNumber || "",
      })))
      .catch(() => {});
  }, []);

  const handleCheckout = async (e) => {
    e.preventDefault();
    setPlacing(true);
    try {
      const token = localStorage.getItem("token");

      const res = await API.post(
        "/orders",
        { shippingAddress: address, couponCode: applied?.code },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      // A failure to save the address must not look like a failed order.
      if (remember) await changeSaved(API.post("/addresses", address, auth()));

      window.dispatchEvent(new Event("cartUpdated"));
      toast.success(`Order ${res.data._id.slice(-8)} placed. Pay for it on the Orders page.`);
      navigate("/orders");
    } catch (error) {
      toast.error(error.response?.data?.message || "Checkout failed");
    } finally {
      setPlacing(false);
    }
  };

  const removeItem = async (productId) => {
    try {
      const token = localStorage.getItem("token");

      const res = await API.delete(`/cart/${productId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setCart(res.data);
      setApplied(null); // the discount has to be worked out again
      window.dispatchEvent(new Event("cartUpdated"));
    } catch (error) {
      console.log(error.response?.data);
    }
  };

  const updateQty = async (productId, quantity) => {
    if (quantity < 1) return;

    try {
      const token = localStorage.getItem("token");

      const res = await API.put(
        "/cart",
        { productId, quantity },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      setCart(res.data);
      setApplied(null); // the discount has to be worked out again
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update quantity");
    }
  };

  useEffect(() => {
    const fetchCart = async () => {
      try {
        const token = localStorage.getItem("token");

        const res = await API.get("/cart", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        setCart(res.data);
      } catch (error) {
        console.log(error.response?.data);
      } finally {
        setLoading(false);
      }
    };

    fetchCart();
  }, []);

  if (loading) return <p className="p-10 text-center text-gray-500">Loading your cart…</p>;

  if (!cart || cart.items.length === 0) {
    return (
      <div className="px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Your cart is empty</h1>
        <Link to="/product" className="mt-4 inline-block underline">Browse products</Link>
      </div>
    );
  }

  const total = cart.items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const step = "h-8 w-8 rounded-lg border border-gray-300";

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-4 text-2xl font-bold text-gray-900">Cart</h1>
      <ul className="divide-y divide-gray-200 border-y border-gray-200">
        {cart.items.map(({ product, quantity }) => (
          <li key={product._id} className="flex gap-4 py-4">
            <img src={product.image || prod} alt="" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = prod; }} className="h-20 w-20 rounded-lg bg-gray-100 object-contain" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-gray-900">{product.name}</p>
              <p className="text-sm text-gray-500">ETB {product.price} each</p>
              <div className="mt-2 flex items-center gap-3">
                <button aria-label="Decrease quantity" className={step} onClick={() => updateQty(product._id, quantity - 1)}>−</button>
                <span>{quantity}</span>
                <button aria-label="Increase quantity" className={step} onClick={() => updateQty(product._id, quantity + 1)}>+</button>
                <button className="text-sm text-red-600" onClick={async () => (await ask(`Remove ${product.name} from your cart?`, { confirmLabel: "Remove", danger: true })) && removeItem(product._id)}>Remove</button>
              </div>
            </div>
            <p className="font-semibold">ETB {(product.price * quantity).toFixed(2)}</p>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex gap-2">
        <input aria-label="Coupon code" placeholder="Coupon code" maxLength={20} value={code} onChange={(e) => { setCode(e.target.value); setApplied(null); }}
          className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm" />
        <button type="button" disabled={!code.trim()} onClick={applyCode} className="rounded-lg border border-gray-300 px-4 text-sm disabled:opacity-50">Apply</button>
      </div>
      {applied && (
        <p className="mt-3 flex justify-between text-sm">
          <span>Discount ({applied.code})</span><span>− ETB {applied.discount.toFixed(2)}</span>
        </p>
      )}
      <p className="mt-4 flex justify-between text-lg font-bold">
        <span>Total</span><span>ETB {(total - (applied?.discount || 0)).toFixed(2)}</span>
      </p>
      <form onSubmit={handleCheckout} className="mt-6 space-y-3">
        <h2 className="text-lg font-bold text-gray-900">Delivery address</h2>
        <p className="text-sm text-gray-500">A delivery fee per seller is added and shown before you pay.</p>
        {saved.length > 0 && (
          <div className="space-y-2">
            <select aria-label="Saved addresses" className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" value={selected}
              onChange={(e) => {
                const found = saved.find((a) => a._id === e.target.value);
                if (found) { fill(found); setRemember(false); } else setSelected("");
              }}>
              <option value="">Use a new address</option>
              {saved.map((a) => <option key={a._id} value={a._id}>{a.fullName}, {a.subcity}, {a.address}{a.isDefault ? " (default)" : ""}</option>)}
            </select>
            {selected && (
              <div className="flex gap-4 text-sm">
                <button type="button" className="underline" onClick={() => changeSaved(API.put(`/addresses/${selected}`, address, auth())).then((d) => d && toast.success("Address updated"))}>Save changes</button>
                <button type="button" className="underline" onClick={() => changeSaved(API.put(`/addresses/${selected}/default`, {}, auth()))}>Make default</button>
                <button type="button" className="text-red-600" onClick={async () => (await ask("Delete this saved address?", { confirmLabel: "Delete", danger: true })) && (await changeSaved(API.delete(`/addresses/${selected}`, auth()))) && setSelected("")}>Delete</button>
              </div>
            )}
          </div>
        )}
        <select required aria-label="Sub-city" className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" value={address.subcity} onChange={(e) => setAddress({ ...address, subcity: e.target.value })}>
          <option value="">Choose your sub-city</option>
          {["Addis Ketema", "Akaky Kaliti", "Arada", "Bole", "Gullele", "Kirkos", "Kolfe Keranio", "Lemi Kura", "Lideta", "Nifas Silk-Lafto", "Yeka"].map((z) => <option key={z}>{z}</option>)}
        </select>
        {[["fullName", "Full name", "name"], ["phone", "Phone number", "tel"], ["city", "City", "address-level2"], ["address", "Woreda, house number or landmark", "street-address"]].map(([field, label, autoComplete]) => (
          <label key={field} className="block text-sm text-gray-700">
            <span className="req">{label}</span>
            <input required maxLength={200} autoComplete={autoComplete} type={field === "phone" ? "tel" : "text"} value={address[field]}
              onChange={(e) => setAddress({ ...address, [field]: e.target.value })}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2" />
          </label>
        ))}
        {!selected && saved.length < 5 && (
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Save this address for next time
          </label>
        )}
        <button disabled={placing} className="w-full rounded-xl bg-brand py-3 font-medium text-white disabled:opacity-50">{placing ? "Placing order…" : "Place order"}</button>
        <p className="text-center text-xs text-gray-500">You pay on the Orders page. This is a test shop, so no real money is charged.</p>
      </form>
    </div>
  );
}

export default Cart;
