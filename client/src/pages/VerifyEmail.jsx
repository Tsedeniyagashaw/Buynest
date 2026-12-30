import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import API from "../services/api";

// A button, so that email scanners opening the link do not use it up.
function VerifyEmail() {
  const { token } = useParams();
  const [message, setMessage] = useState("");
  const confirm = () => API.post("/auth/verify-email", { token })
    .then((res) => setMessage(res.data.message))
    .catch((error) => setMessage(error.response?.data?.message || "Something went wrong"));

  return (
    <main className="mx-auto max-w-sm space-y-4 p-10 text-center">
      <h1 className="text-2xl font-bold">Confirm your email</h1>
      {message ? <p role="status">{message}</p> : <button className="rounded-lg bg-brand px-4 py-2 text-white" onClick={confirm}>Confirm</button>}
      <p><Link to="/login" className="underline">Go to BuyNest</Link></p>
    </main>
  );
}

export default VerifyEmail;
