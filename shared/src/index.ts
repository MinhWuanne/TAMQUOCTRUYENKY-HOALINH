export type NationCode = "WEI" | "SHU" | "WU";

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
