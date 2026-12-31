import { useEffect, useState } from "react";
import API from "../services/api";

function DeliveryCode({ order, label, large }) {
  const [codes, setCodes] = useState([]);
  useEffect(() => {
    API.get(`/deliveries/codes/${order._id}`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then((res) => setCodes(res.data))
      .catch(() => setCodes([]));
  }, [order]);
  if (large && codes.length) {
    return (
      <div className="my-3 rounded-xl border-2 border-dashed border-weaver p-4 text-center">
        <p className="text-sm text-gray-600">{label}</p>
        <p className="mt-1 text-3xl font-bold tracking-widest text-gray-900">{codes.join(", ")}</p>
      </div>
    );
  }
  return codes.length ? <p className="my-2 text-sm font-medium">{label}: {codes.join(", ")}</p> : null;
}

export default DeliveryCode;
