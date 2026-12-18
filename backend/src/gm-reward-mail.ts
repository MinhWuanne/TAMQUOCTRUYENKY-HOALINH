import { getGmItemCatalog } from "./gm-item-catalog.js";

export const MAX_GM_REWARD_QUANTITY = 9999;

/**
 * Build the legacy CTXD attachment expression from the packaged GM allowlist.
 * The old PHP GM uses "diamond,<n>" / "gold,<n>" for currencies and appends
 * the amount to hero/item/tech codes that already end with a comma.
 */
export function buildGmRewardAttachment(itemCode: string, quantity: number): string {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_GM_REWARD_QUANTITY) {
    throw new Error("Số lượng phải là số nguyên từ 1 đến 9.999.");
  }
  if (itemCode === "diamond" || itemCode === "gold") return \`\${itemCode},\${quantity}\`;

  const item = getGmItemCatalog().find((entry) => entry.code === itemCode);
  if (!item || !["hero", "item", "resource"].includes(item.category) || !itemCode.endsWith(",")) {
    throw new Error("Mã phần thưởng không nằm trong danh sách GM gốc được phép gửi.");
  }
  return \`\${itemCode}\${quantity}\`;
}
