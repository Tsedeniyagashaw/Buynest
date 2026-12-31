// Every order-related alert has the type "order", so the message says which page it belongs to.
export default function pageFor({ type, message }) {
  if (type === "seller") return "/seller/profile";
  if (/is sold out|is running low/.test(message)) return "/seller/inventory";
  if (/^Your statement/.test(message)) return "/seller/reports";
  if (/^Return/.test(message)) return "/seller/returns";
  return "/seller/orders";
}
