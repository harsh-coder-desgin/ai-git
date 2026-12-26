export default function totalCost(tokenCost, searchCost, searchCount) {
  if (!tokenCost.available) return null;
  if (searchCount > 0 && !searchCost.available) return null;
  return tokenCost.totalCostValue + (searchCost.searchCostValue ?? 0);
}