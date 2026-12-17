export type GmItemCategory = "hero" | "item" | "currency" | "resource" | "other";
export type GmCatalogItem = { code: string; category: GmItemCategory; id: number | null; name: string; line: number };

const ORIGINAL_ITEM_TXT = String.raw`diamond1;请选择
diamond;请选择
tech,;科技点
item,105,;将星币礼包(20w)
item,102,;20亿礼包
item,112,;4000w元宝礼包
item,18,;橙色精炼石
item,9105,;VIP卡
item,10392,;VIP卡碎片
item,74,;幻影道具
item,21,：战功册

hero,686,;赵子龙（蓝金）
hero,696,;月神貂蝉（蓝金）
hero,716,;孙伯符（蓝金）
hero,496,;诸葛亮（蓝金）
hero,396,;周瑜（蓝金）
hero,556,;郭嘉（蓝金）
hero,666,;左慈（蓝金）
hero,316,;典韦（蓝金）
hero,456,;张飞（蓝金）
hero,526,;曹操（蓝金）
hero,576,;孙权（蓝金）
hero,476,;刘备（蓝金）
hero,806,;黄忠（蓝金）

hero,726,;火神祝融（蓝金）
hero,736,;太史子义（蓝金）
hero,746,;司马仲达（蓝金）

hero,776,;徐晃（蓝金）
hero,786,;诸葛孔明（蓝金）
hero,796,;绝世无双（蓝金）


hero,506,;许褚（金）
hero,516,;夏侯渊（金色）
hero,616,;孟获（粉色）
hero,6425,;吕玲绮（粉色）

hero,816,;神吕布（蓝金）
hero,926,;神关羽（蓝金）
hero,946,;黄阿丑（蓝金）
hero,966,;神周公瑾（蓝金）
hero,546,;神张文远（蓝金）


item,10395,;觉醒丹

item,10292,;命格经验

item,2031,;宝物经验

item,5005,;随机宝箱
item,103,;经验礼包(100w)
item,10409,;逆天改命石
item,10411,;孙夫人继承石
item,107,;精炼石礼包(10w个)
item,108,;战功册礼包(10w个)

item,6001,;轩辕
item,6010,;和氏璧

item,6051,;鸣鸿刀
item,6052,;离火扇

item,6053,;卓越鸣鸿刀
item,6054,;卓越离火扇

item,6059,;定制鸣鸿刀
item,6055,;定制离火扇

item,6207,;红车精华

item,10166,;画影剑材料
item,10167,;明光头盔材料
item,10168,;明光铠甲材料
item,10169,;明光腰带材料
item,10293,;纯钧剑材料
item,10294,;煞灵头盔材料
item,10295,;煞灵铠甲材料
item,10296,;煞灵腰带材料

item,5520,;蓝骍巨兽车
item,5523,;霸王猛虎车
item,5524,;汗血战羊车

item,9324,;以战养战精华
item,9325,;攻其不备精华
item,9326,;兴师动众精华
item,9327,;天衣无缝精华
item,9328,;时来运转精华
item,9329,;生死相依精华
item,9330,;柔中带刚精华
item,9331,;刚强不屈精华`;

let cached: { items: GmCatalogItem[]; ignoredLines: number } | null = null;

function parseOriginalCatalog(): { items: GmCatalogItem[]; ignoredLines: number } {
  const items: GmCatalogItem[] = [];
  let ignoredLines = 0;
  ORIGINAL_ITEM_TXT.split(String.fromCharCode(10)).forEach((line, index) => {
    if (!line.trim()) return;
    const columns = line.split(";");
    // The original PHP uses explode(';') and only renders exactly two columns.
    if (columns.length !== 2 || !columns[0]?.trim() || !columns[1]?.trim()) { ignoredLines += 1; return; }
    const code = columns[0].trim();
    const name = columns[1].trim();
    const tokens = code.split(",").map((part) => part.trim());
    const kind = tokens[0] ?? "";
    const category: GmItemCategory = kind === "hero" ? "hero" : kind === "item" ? "item" : kind === "diamond" || kind === "diamond1" ? "currency" : kind === "tech" ? "resource" : "other";
    const numericId = tokens[1] ?? "";
    items.push({ code, category, id: numericId.length > 0 && [...numericId].every((character) => character >= "0" && character <= "9") ? Number(numericId) : null, name, line: index + 1 });
  });
  return { items, ignoredLines };
}

function catalog() {
  if (!cached) cached = parseOriginalCatalog();
  return cached;
}

export function getGmItemCatalog(): GmCatalogItem[] {
  return catalog().items.map((item) => ({ ...item }));
}

export function getGmItemCatalogDiagnostics(): { ignoredLines: number } {
  return { ignoredLines: catalog().ignoredLines };
}

export function searchGmItemCatalog(query = "", category: GmItemCategory | "all" = "all"): GmCatalogItem[] {
  const normalized = query.trim().toLocaleLowerCase();
  return catalog().items.filter((item) => {
    const categoryMatches = category === "all" || item.category === category;
    const queryMatches = !normalized || [item.name, item.code, item.id === null ? "" : String(item.id)].some((value) => value.toLocaleLowerCase().includes(normalized));
    return categoryMatches && queryMatches;
  }).map((item) => ({ ...item }));
}
