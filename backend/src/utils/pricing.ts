const BREED_BASE_PRICES: Record<string, number> = {
  '金毛寻回犬': 2000,
  '拉布拉多': 1800,
  '柯基': 2500,
  '泰迪': 1500,
  '比熊': 1800,
  '英短蓝猫': 2000,
  '美短': 1800,
  '布偶猫': 5000,
  '波斯猫': 3500,
  '哈士奇': 2000,
  '萨摩耶': 2500,
  '柴犬': 3000,
  '边牧': 2500,
  '德牧': 3000,
};

export function calculateSuggestedPrice(
  breed: string,
  healthScore: number,
  hasPedigree: boolean,
  ageMonths: number
): { min: number; max: number } {
  const basePrice = BREED_BASE_PRICES[breed] || 2000;

  let multiplier = 1.0;

  multiplier += (healthScore - 80) / 100;

  if (hasPedigree) {
    multiplier += 0.3;
  }

  if (ageMonths >= 2 && ageMonths <= 6) {
    multiplier += 0.1;
  } else if (ageMonths > 12) {
    multiplier -= 0.2;
  }

  const avgPrice = basePrice * multiplier;
  const minPrice = Math.round(avgPrice * 0.85);
  const maxPrice = Math.round(avgPrice * 1.15);

  return { min: minPrice, max: maxPrice };
}

export const CREDIT_SCORE_THRESHOLD = 60;

export function checkCreditRisk(
  buyerScore: number,
  sellerScore: number
): { passed: boolean; reason?: string } {
  if (buyerScore < CREDIT_SCORE_THRESHOLD) {
    return { passed: false, reason: `买家信用分(${buyerScore})低于阈值(${CREDIT_SCORE_THRESHOLD})` };
  }
  if (sellerScore < CREDIT_SCORE_THRESHOLD) {
    return { passed: false, reason: `卖家信用分(${sellerScore})低于阈值(${CREDIT_SCORE_THRESHOLD})` };
  }
  return { passed: true };
}
