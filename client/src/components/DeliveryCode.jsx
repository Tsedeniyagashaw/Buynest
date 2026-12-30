import { useEffect, useState } from "react";
import API from "../services/api";

function DeliveryCode({ order, label }) {
  const [codes, setCodes] = useState([]);
  useEffect(() => {
    API.get(`/deliveries/codes/${order._id}`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then((res) => setCodes(res.data))
      .catch(() => setCodes([]));
  }, [order]);
  return codes.length ? <p className="my-2 text-sm font-medium">{label}: {codes.join(", ")}</p> : null;
}

export default DeliveryCode;
