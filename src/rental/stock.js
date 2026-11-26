/** Out of stock only when stock is a finite number <= 0; missing stock means available. */
export function isInStock(stock) {
  if (stock === undefined || stock === null || stock === '') return true;
  const n = Number(stock);
  return Number.isFinite(n) ? n > 0 : true;
}
