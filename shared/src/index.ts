export type NationCode = "WEI" | "SHU" | "WU" | "QUN";

export interface ApiHealth {
  status: "ok" | "error";
  service?: string;
  timestamp?: string;
}

export interface PlayerProfile {
  id: string;
  serverId: string;
  displayName: string;
  nation: NationCode | null;
}


export interface HeroBaseStats {
  hp: number;
  attack: number;
  defense: number;
  speed: number;
}

export interface HeroSkillDefinition {
  code: string;
  name: string;
  description: string;
  type: string;
  unlockLevel: number;
}

export interface HeroCatalogEntry {
  id: string;
  code: string;
  name: string;
  title: string;
  nation: NationCode;
  rarity: string;
  role: string;
  baseStats: HeroBaseStats;
  skills: HeroSkillDefinition[];
}

export interface OwnedHero {
  instanceId: string;
  heroId: string;
  code: string;
  name: string;
  title: string;
  nation: NationCode;
  rarity: string;
  role: string;
  level: number;
  experience: number;
  stars: number;
  acquiredSource: string;
  acquiredAt: string;
  baseStats: HeroBaseStats;
}
