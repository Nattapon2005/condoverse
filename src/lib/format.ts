export const money = (value: number | string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "THB",
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 0,
  }).format(Number(value));
export const shortMoney = (value: number | string) =>
  `฿${(Number(value) / 1000000).toFixed(1)}M`;
export const pretty = (s: string) =>
  s
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
export function serialize<T>(value: T) {
  return JSON.parse(JSON.stringify(value));
}
export function listingPrice(value: { listingType?: string; rentalPrice?: string | null; price?: string; startingPrice?: string }) {
  return value.listingType === "RENT" ? `${money(value.rentalPrice || 0)} / เดือน` : money(value.price || value.startingPrice || 0);
}
