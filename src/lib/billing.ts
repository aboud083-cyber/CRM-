export type DocumentData = {
  kind: string;
  number: string;
  client: string;
  issuer: string;
  description: string;
  date: string;
  expires: string;
  quantity: number;
  price: number;
  tax: number;
  currency: string;
  terms: string;
};
export function amounts(d: Pick<DocumentData, "quantity" | "price" | "tax">) {
  const net = Math.round(d.price * 100) * d.quantity;
  const tax = Math.round((net * d.tax) / 100);
  return { net: net / 100, tax: tax / 100, gross: (net + tax) / 100 };
}
export async function download(d: DocumentData) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF();
  const total = amounts(d);
  const money = (n: number) =>
    n.toFixed(2).replace(".", ",") + " " + d.currency;
  const date = (v: string) => v.split("-").reverse().join("/");
  function label(
    text: string,
    x: number,
    y: number,
    width: number,
    size = 11,
    bold = false,
    right = false,
  ) {
    pdf.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size);
    const lines = pdf.splitTextToSize(text, width);
    pdf.text(lines, x, y, { align: right ? "right" : "left" });
    return y + lines.length * size * 0.43;
  }
  if (
    /[^\u0020-\u00ff\r\n€’œŒ–—…]/u.test(
      [d.issuer, d.description, d.terms, d.number, d.client].join(""),
    )
  )
    throw Error(
      "Le PDF accepte les caractères latins occidentaux. Vérifie les caractères spéciaux.",
    );
  pdf
    .setFillColor(22, 21, 19)
    .rect(0, 0, 210, 46, "F")
    .setTextColor(244, 205, 127);
  label(d.kind.toUpperCase(), 17, 22, 82, 22, true);
  pdf.setTextColor(255, 255, 255);
  label(d.number, 17, 34, 92, 11);
  label("Émis le " + date(d.date), 193, 21, 80, 11, false, true);
  label(
    (d.kind === "Devis" ? "Valable au " : "Échéance au ") + date(d.expires),
    193,
    32,
    80,
    11,
    false,
    true,
  );
  pdf.setTextColor(132, 91, 28);
  label("ÉMETTEUR", 17, 61, 75, 10, true);
  label("DESTINATAIRE", 110, 61, 80, 10, true);
  pdf.setTextColor(25, 25, 25);
  const y =
    Math.max(label(d.issuer, 17, 71, 81), label(d.client, 110, 71, 81)) + 9;
  if (y > 145) throw Error("Réduis les coordonnées pour tenir sur une page.");
  pdf.setFillColor(248, 240, 221).rect(15, y, 180, 13, "F");
  label("Prestation", 18, y + 8, 80, 10, true);
  label("Qté", 121, y + 8, 22, 10, true, true);
  label("Prix HT", 156, y + 8, 32, 10, true, true);
  label("Total HT", 192, y + 8, 34, 10, true, true);
  const z = y + 23;
  label(String(d.quantity), 121, z, 22, 10, false, true);
  label(money(d.price), 156, z, 34, 10, false, true);
  label(money(total.net), 192, z, 35, 10, false, true);
  const bottom = label(d.description, 18, z, 82, 10) + 9;
  if (bottom > 225) throw Error("Réduis le texte pour tenir sur une page.");
  pdf.setDrawColor(214, 191, 148).line(16, bottom, 194, bottom);
  const end = label(d.terms, 17, bottom + 11, 80, 10);
  if (end > 275) throw Error("Réduis les conditions pour tenir sur une page.");
  ["Total HT", "TVA (" + d.tax + " %)", "Total TTC"].forEach((v, i) => {
    const row = bottom + 12 + i * 12;
    label(v, 104, row, 40, 11, i === 2);
    label(
      money([total.net, total.tax, total.gross][i]),
      193,
      row,
      48,
      11,
      i === 2,
      true,
    );
  });
  pdf.setTextColor(110, 100, 81);
  label("Voltane CRM    /    " + d.number, 17, 286, 178, 9);
  pdf.save(d.kind + "-" + d.number.replace(/[^a-z0-9-]/gi, "_") + ".pdf");
}
