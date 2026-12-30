const money = (n) => `ETB ${Number(n).toFixed(2)}`;

export async function buildReceipt(order) {
  // Loaded only when a receipt is asked for, because the libraries are large.
  const { jsPDF } = await import("jspdf");
  const { autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF();
  const a = order.shippingAddress || {};
  const fee = order.deliveryFee || 0;

  doc.setFontSize(16).text("BuyNest: Payment receipt", 14, 16);
  doc.setFontSize(10).text([
    `Order: ${order._id}`,
    `Paid on: ${new Date(order.paidAt).toLocaleDateString("en-GB")}`,
    `Payment reference: ${order.paymentReference || "-"}`,
    `Status when downloaded: ${order.status}`,
    `Buyer: ${a.fullName || "-"}, ${a.phone || "-"}`,
    `Address: ${[a.address, a.subcity, a.city].filter(Boolean).join(", ")}`,
  ], 14, 26, { maxWidth: 180 });

  autoTable(doc, {
    startY: 62,
    head: [["Item", "Quantity", "Price", "Amount"]],
    body: order.orderItems.map((i) => [i.name, i.quantity, money(i.price), money(i.price * i.quantity)]),
    foot: [["Delivery fee", "", "", money(fee)], ["Total paid", "", "", money(order.totalPrice)]],
    showFoot: "lastPage",
    headStyles: { fillColor: [64, 64, 64] },
    footStyles: { fillColor: [247, 247, 247], textColor: 20 },
  });

  doc.setFontSize(9).setTextColor(100)
    .text("Test shop: no real money was received. This is not a tax invoice.", 14, doc.lastAutoTable.finalY + 10);
  return doc;
}

export async function downloadReceipt(order) {
  (await buildReceipt(order)).save(`buynest-receipt-${order._id.slice(-8)}.pdf`);
}
