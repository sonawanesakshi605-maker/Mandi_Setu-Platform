/**
 * Pure financial and agricultural market calculation helpers.
 * Net Realization = Gross Selling Value - Transportation Cost - Handling Cost - Other Costs
 */
export function calculateNetRealization({
  pricePerQuintal,
  quantityQuintal,
  transportationCost = 0,
  handlingCost = 0,
  otherCosts = 0
}) {
  const price = Number(pricePerQuintal);
  const qty = Number(quantityQuintal);
  const transport = Number(transportationCost);
  const handling = Number(handlingCost);
  const other = Number(otherCosts);

  if (!Number.isFinite(price) || price < 0) {
    throw new Error('Price per quintal must be a non-negative number');
  }
  if (!Number.isFinite(qty) || qty <= 0) {
    throw new Error('Quantity in quintals must be greater than zero');
  }
  if ([transport, handling, other].some((v) => !Number.isFinite(v) || v < 0)) {
    throw new Error('Costs must be non-negative numbers');
  }

  const grossSellingValue = Math.round(price * qty * 100) / 100;
  const totalExpenses = Math.round((transport + handling + other) * 100) / 100;
  const netRealization = Math.round((grossSellingValue - totalExpenses) * 100) / 100;
  const netPerQuintal = Math.round((netRealization / qty) * 100) / 100;

  return {
    grossSellingValue,
    totalExpenses,
    netRealization,
    netPerQuintal
  };
}

export function compareMandiOptions(options) {
  if (!Array.isArray(options) || options.length === 0) return [];

  const computed = options.map((opt) => {
    const calc = calculateNetRealization({
      pricePerQuintal: opt.modalPrice,
      quantityQuintal: opt.quantityQuintal,
      transportationCost: opt.transportationCost,
      handlingCost: opt.handlingCost,
      otherCosts: opt.otherCosts
    });
    return {
      ...opt,
      ...calc
    };
  });

  const maxNet = Math.max(...computed.map((c) => c.netRealization));
  const minNet = Math.min(...computed.map((c) => c.netRealization));

  return computed
    .map((item) => ({
      ...item,
      isHighestEstimatedNet: item.netRealization === maxNet,
      differenceFromLowest: Math.round((item.netRealization - minNet) * 100) / 100
    }))
    .sort((a, b) => b.netRealization - a.netRealization);
}
