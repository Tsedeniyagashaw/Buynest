const crypto = require("crypto");

// Set CLOUDINARY_URL=cloudinary://<key>:<secret>@<cloud name> to store product pictures there.
const isEnabled = () => Boolean(process.env.CLOUDINARY_URL);

const uploadImage = async (data, mime) => {
  const { username: key, password: secret, hostname: cloud } = new URL(process.env.CLOUDINARY_URL);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const form = new FormData();
  form.append("file", new Blob([data], { type: mime }));
  form.append("api_key", key);
  form.append("timestamp", timestamp);
  form.append("signature", crypto.createHash("sha1").update(`timestamp=${timestamp}${secret}`).digest("hex"));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`,
    { method: "POST", body: form, signal: AbortSignal.timeout(20000) });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.secure_url) throw new Error(`Cloudinary ${res.status}: ${body?.error?.message || "upload failed"}`);
  return body.secure_url;
};

module.exports = { isEnabled, uploadImage };
