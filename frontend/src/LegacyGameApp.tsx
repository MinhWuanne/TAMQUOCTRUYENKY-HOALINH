import { useEffect, useRef, useState } from "react";
import type { ApiHealth, HeroCatalogEntry, NationCode, OwnedHero } from "@tamquoc/shared";
import GameScene from "./components/GameScene";
import BattlefieldScene from "./components/BattlefieldScene";
import PhaserWorldMap from "./components/PhaserWorldMap";

type Step = "account" | "server" | "nation" | "character" | "complete";
type Nation = { code: NationCode; name: string; title: string; motto: string; description: string; emblem: string; tone: string };
type GameServer = { id: string; code: string; name: string; status: "OPEN" | "MAINTENANCE" | "CLOSED" };
type CharacterProfile = { id: string; serverId: string; displayName: string; nation: NationCode };
type CharacterDetail = CharacterProfile & { serverCode: string; serverName: string; level: number; experience: number; createdAt: string; inventory: { code: string; name: string; quantity: number }[] };
type NationRankItem = { rank:number; characterId:string; displayName:string; contributionPoints:number; territoryVictories:number };
type NationRankingData = { nation:NationCode; myRank:number|null; myContribution:{contribution_points:number;territory_victories:number}; ranking:NationRankItem[] };
type NationEventWindow = { eventCode:string; name:string; description:string; timezone:string; startTime:string; endTime:string; weekdays:string[]; activeNow:boolean; localTime:string; localDate:string };
type NationEvent = { code:string; name:string; description:string; configuredWindows:NationEventWindow[]; activeNow:boolean };
type NationEventData = { nation:NationCode; events:NationEvent[] };
type NationOffice = { code:string; name:string; description:string; rankOrder:number; maxSeats:number; holders:{characterId:string;displayName:string;seatNo:number;appointedAt:string;termEndsAt:string|null}[] };
type NationOfficeData = { nation:NationCode; offices:NationOffice[] };
type WorldTerritory = { code:string; name:string; regionName:string; description:string; mapX:number; mapY:number; ownerNation:NationCode|null; garrisonHp:number; garrisonAttack:number; garrisonDefense:number; captureThreshold:number; influenceReward:number; attackCooldownSeconds:number; playerCooldownSeconds:number; influenceByNation:{WEI:number;SHU:number;WU:number;QUN:number} };
type QuestEntry = { code: string; title: string; description: string; target: number; progress: number; rewardExp: number; rewardStones: number; claimed: boolean; completed: boolean };
type NotificationEntry = { id: string; type: string; title: string; message: string; payload: { battleId?: string } | null; readAt: string | null; createdAt: string };
type EquipmentEntry = { code: string; name: string; slot_code: "WEAPON" | "ARMOR" | "ACCESSORY"; description: string; hp_bonus: number; attack_bonus: number; defense_bonus: number; instance_id: string | null; enhancement_level: number | null; equipped_slot: string | null };
type FormationHero = { instanceId: string; name: string; title: string; level: number; stars: number };
type FormationSlot = { slot: number; hero: FormationHero | null; active?: boolean };
type ArmyView = { teamNo: number; teamName: string; formationType: "ODD" | "EVEN"; activeSlots: number[]; slots: FormationSlot[] };
type ArmyFormationResponse = { characterLevel: number; armies: ArmyView[]; roster: FormationHero[] };
type CampaignStage = { code: string; name: string; chapterName: string; description: string; enemyName: string; rewardExp: number; cleared: boolean; unlocked: boolean };
type PvPOpponent = { characterId: string; displayName: string; nation: NationCode; teamNo: number; teamName: string; formationType: "ODD" | "EVEN"; heroCount: number };
type BattleHistoryEntry = { battleId: string; mode: "CAMPAIGN" | "SIEGE" | "PVP"; status: "VICTORY" | "DEFEAT" | "DRAW"; createdAt: string; result: AutoBattleResult };
type AutoBattleUnit = {
  instanceId: string; name: string; slot: number; maxHp: number; hp: number;
  attack: number; defense: number; speed: number; rage: number;
  skill: { name: string; powerPercent: number; rageCost?: number } | null;
  effects: { type: string; remainingActions: number }[]; revived: boolean;
};
type AutoBattleReplayState = {
  sideA: ({ instanceId: string; hp: number; rage: number; effects: { type: string; remainingActions: number }[]; revived: boolean } | null)[];
  sideB: ({ instanceId: string; hp: number; rage: number; effects: { type: string; remainingActions: number }[]; revived: boolean } | null)[];
};
type AutoBattleLog = {
  sequence: number; cycle: number; side: "A" | "B"; slot: number; actor: string;
  action: "NORMAL" | "SKILL" | "SKIP" | "DEFEAT" | "REVIVE"; target: string | null; targetSlots?: number[]; damage: number; healing: number;
  rageAfter: number | null; message: string; state: AutoBattleReplayState;
};
type AutoBattleResult = {
  battleId: string; mode: "CAMPAIGN" | "SIEGE" | "PVP"; name: string;
  territoryCode?: string | null; status: "VICTORY" | "DEFEAT" | "DRAW";
  winner: "A" | "B" | null; firstSide: "A" | "B"; cycles: number;
  attackerPower: number; defenderPower: number;
  sideA: (AutoBattleUnit | null)[]; sideB: (AutoBattleUnit | null)[];
  initialState: AutoBattleReplayState;
  log: AutoBattleLog[]; rewardExp: number; powerFormula: string;
};
type BattleState = {
  battleId: string;
  territoryCode?: string | null;
  status: "ACTIVE" | "VICTORY" | "DEFEAT" | "DRAW";
  turn: number;
  hero: { name?: string; title?: string; level?: number; hp: number; maxHp: number };
  enemy: { name: string; hp: number; maxHp: number };
  lastLog: string;
  rewardExp: number;
  mana: { current: number; max: number };
  skill: { name: string; cost: number; powerPercent: number } | null;
  auto?: AutoBattleResult;
};

function toBattleState(auto: AutoBattleResult): BattleState {
  const lead = auto.sideA.find((unit) => unit !== null);
  const foe = auto.sideB.find((unit) => unit !== null);
  return {
    battleId: auto.battleId,
    territoryCode: auto.territoryCode ?? (auto.mode === "SIEGE" ? auto.name : null),
    status: auto.status,
    turn: auto.cycles,
    hero: { name: lead?.name, hp: lead?.hp ?? 0, maxHp: lead?.maxHp ?? 1 },
    enemy: { name: foe?.name ?? auto.name, hp: foe?.hp ?? 0, maxHp: foe?.maxHp ?? 1 },
    lastLog: auto.log.at(-1)?.message ?? "Trß║¡n chiß║┐n ─æ├ú kß║┐t th├║c.",
    rewardExp: auto.rewardExp,
    mana: { current: 0, max: 200 },
    skill: null,
    auto,
  };
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init.headers as Record<string, string> | undefined) },
  });
  const payload = await response.json().catch(() => ({})) as { message?: string };
  if (!response.ok) throw new Error(payload.message || "Kh├┤ng thß╗â kß║┐t nß╗æi m├íy chß╗º. Vui l├▓ng thß╗¡ lß║íi.");
  return payload as T;
}

const nations: Nation[] = [
  { code: "WEI", name: "Ngß╗Ñy", title: "H├╣ng cß╗⌐ ph╞░╞íng Bß║»c", motto: "Kß╗╖ c╞░╞íng ┬╖ M╞░u l╞░ß╗úc ┬╖ Thiß║┐t huyß║┐t", description: "Lß║Ñy ph├⌐p tß║»c v├á t├ái trß╗ï quß╗æc l├ám trß╗ìng. Quy tß╗Ñ nhß╗»ng m╞░u s─⌐ v├á danh t╞░ß╗¢ng kiß╗çt xuß║Ñt.", emblem: "Θ¡Å", tone: "wei" },
  { code: "SHU", name: "Thß╗Ñc", title: "Ch├¡nh thß╗æng T├óy Xuy├¬n", motto: "Nh├ón ngh─⌐a ┬╖ Trung d┼⌐ng ┬╖ ─Éß╗ông t├óm", description: "Trß╗ìng ngh─⌐a kh├¡ v├á l├▓ng trung th├ánh. X├óy dß╗▒ng c╞í nghiß╗çp bß║▒ng niß╗üm tin v├á t├¼nh huynh ─æß╗ç.", emblem: "Φ£Ç", tone: "shu" },
  { code: "WU", name: "Ng├┤", title: "B├í chß╗º v├╣ng Giang ─É├┤ng", motto: "Thß╗ºy chiß║┐n ┬╖ Ki├¬n ─æß╗ïnh ┬╖ Tß╗▒ c╞░ß╗¥ng", description: "Dß╗▒a v├áo ─æß╗ïa thß║┐ s├┤ng n╞░ß╗¢c v├á ├╜ ch├¡ tß╗▒ c╞░ß╗¥ng ─æß╗â giß╗» vß╗»ng giang s╞ín.", emblem: "σÉ│", tone: "wu" },
  { code: "QUN", name: "Quß║ºn", title: "H├áo kiß╗çt thi├¬n hß║í", motto: "Tß╗▒ do ┬╖ Dß╗ï s─⌐ ┬╖ H├╣ng t├óm", description: "Quy tß╗Ñ nhß╗»ng anh h├╣ng kh├┤ng thuß╗Öc ba thß║┐ lß╗▒c Ngß╗Ñy, Thß╗Ñc, Ng├┤.", emblem: "τ╛ñ", tone: "qun" },
];

const steps = [
  { id: "account", label: "T├ái khoß║ún" },
  { id: "server", label: "M├íy chß╗º" },
  { id: "nation", label: "Quß╗æc gia" },
  { id: "character", label: "Nh├ón vß║¡t" },
];

export default function App() {
  const [apiStatus, setApiStatus] = useState("─Éang kiß╗âm tra m├íy chß╗º...");
  const [step, setStep] = useState<Step>("account");
  const [accountMode, setAccountMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [server, setServer] = useState("hoa-linh-01");
  const [servers, setServers] = useState<GameServer[]>([]);
  const [serverName, setServerName] = useState("Hoa Linh ┬╖ Khß╗ƒi Nguy├¬n");
  const [characterName, setCharacterName] = useState("");
  const [nation, setNation] = useState<NationCode | null>(null);
  const [accountEmail, setAccountEmail] = useState("");
  const [profile, setProfile] = useState<CharacterDetail | null>(null);
  const [renameName, setRenameName] = useState("");
  const [completeView, setCompleteView] = useState<"profile" | "heroes" | "battle" | "campaign" | "formation" | "equipment" | "quests" | "world" | "pvp" | "history" | "inventory" | "notifications">("profile");
  const [heroCatalog, setHeroCatalog] = useState<HeroCatalogEntry[]>([]);
  const [ownedHeroes, setOwnedHeroes] = useState<OwnedHero[]>([]);
  const [heroNationFilter, setHeroNationFilter] = useState<"ALL" | NationCode>("ALL");
  const [heroRarityFilter, setHeroRarityFilter] = useState("ALL");
  const [heroSearch, setHeroSearch] = useState("");
  const [selectedHeroId, setSelectedHeroId] = useState<string | null>(null);
  const [heroesLoading, setHeroesLoading] = useState(false);
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [campaignStages, setCampaignStages] = useState<CampaignStage[]>([]);
  const [pvpOpponents, setPvpOpponents] = useState<PvPOpponent[]>([]);
  const [battleHistory, setBattleHistory] = useState<BattleHistoryEntry[]>([]);
  const [formationSlots, setFormationSlots] = useState<FormationSlot[]>([]);
  const [formationRoster, setFormationRoster] = useState<FormationHero[]>([]);
  const [armies, setArmies] = useState<ArmyView[]>([]);
  const [selectedArmyNo, setSelectedArmyNo] = useState(1);
  const [characterLevelForArmies, setCharacterLevelForArmies] = useState(1);
  const [equipmentEntries, setEquipmentEntries] = useState<EquipmentEntry[]>([]);
  const [smithingStones, setSmithingStones] = useState(0);
  const [questEntries, setQuestEntries] = useState<QuestEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationEntry[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [worldTerritories, setWorldTerritories] = useState<WorldTerritory[]>([]);
  const [worldControlCounts, setWorldControlCounts] = useState({WEI:0,SHU:0,WU:0,QUN:0,NEUTRAL:0});
  const [selectedTerritoryCode, setSelectedTerritoryCode] = useState("");
  const [worldMapZoom, setWorldMapZoom] = useState(1);
  const [worldMapPan, setWorldMapPan] = useState({ x: 0, y: 0 });
  const [worldMapDragging, setWorldMapDragging] = useState(false);
  const worldMapDragRef = useRef<{ pointerId: number; startX: number; startY: number; originX: number; originY: number } | null>(null);
  const [nationRanking, setNationRanking] = useState<NationRankingData | null>(null);
  const [nationEvents, setNationEvents] = useState<NationEventData | null>(null);
  const [nationOffices, setNationOffices] = useState<NationOfficeData | null>(null);
  const [selectedStageCode, setSelectedStageCode] = useState("CHAPTER_1_STAGE_1");
  const [battleBusy, setBattleBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<ApiHealth>("/api/health")
      .then((data) => setApiStatus(data.status === "ok" ? "Hß╗ç thß╗æng API trß╗▒c tuyß║┐n ┬╖ Database kß║┐t nß╗æi" : "API ch╞░a sß║╡n s├áng"))
      .catch(() => setApiStatus("API ch╞░a kß║┐t nß╗æi"));

    apiRequest<{ account: { id: string; email: string } }>("/api/auth/me")
      .then(async ({ account }) => {
        setAccountEmail(account.email);
        const data = await apiRequest<{ servers: GameServer[] }>("/api/servers");
        setServers(data.servers);
        if (data.servers[0]) {
          setServer(data.servers[0].code);
          setServerName(data.servers[0].name);
        }
        setStep("server");
      })
      .catch(() => undefined);
  }, []);

  function beginWorldMapPan(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
    worldMapDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: worldMapPan.x,
      originY: worldMapPan.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setWorldMapDragging(true);
  }

  function moveWorldMapPan(event: React.PointerEvent<HTMLDivElement>) {
    const drag = worldMapDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const nextX = Math.max(-220, Math.min(220, drag.originX + event.clientX - drag.startX));
    const nextY = Math.max(-160, Math.min(160, drag.originY + event.clientY - drag.startY));
    setWorldMapPan({ x: nextX, y: nextY });
  }

  function endWorldMapPan(event: React.PointerEvent<HTMLDivElement>) {
    if (worldMapDragRef.current?.pointerId !== event.pointerId) return;
    worldMapDragRef.current = null;
    setWorldMapDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  const selectedNation = nations.find((item) => item.code === nation);
  const stepIndex = steps.findIndex((item) => item.id === step);

  async function continueAccount() {
    setError("");
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email)) return setError("Vui l├▓ng nhß║¡p ─æß╗ïa chß╗ë email hß╗úp lß╗ç.");
    if (password.length < 8) return setError("Mß║¡t khß║⌐u phß║úi c├│ tß╗æi thiß╗âu 8 k├╜ tß╗▒.");
    setBusy(true);
    try {
      const data = await apiRequest<{ account: { id: string; email: string } }>(`/api/auth/${accountMode}`, {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setAccountEmail(data.account.email);
      const serverData = await apiRequest<{ servers: GameServer[] }>("/api/servers");
      setServers(serverData.servers);
      if (!serverData.servers.length) throw new Error("Hiß╗çn ch╞░a c├│ m├íy chß╗º khß║ú dß╗Ñng.");
      setServer(serverData.servers[0].code);
      setServerName(serverData.servers[0].name);
      setStep("server");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â x├íc thß╗▒c t├ái khoß║ún.");
    } finally {
      setBusy(false);
    }
  }

  async function continueServer() {
    setError("");
    setBusy(true);
    try {
      const data = await apiRequest<{ character: CharacterProfile | null }>(`/api/characters?serverCode=${encodeURIComponent(server)}`);
      if (data.character) {
        const detail = await apiRequest<{ character: CharacterDetail }>(`/api/characters/profile?serverCode=${encodeURIComponent(server)}`);
        setProfile(detail.character);
        setCharacterName(detail.character.displayName);
        setNation(detail.character.nation);
        setServerName(detail.character.serverName);
        setStep("complete");
      } else {
        setStep("nation");
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â kiß╗âm tra nh├ón vß║¡t.");
    } finally {
      setBusy(false);
    }
  }

  async function continueCharacter() {
    setError("");
    if (!/^[\p{L}\p{N}_ ]{3,16}$/u.test(characterName.trim())) return setError("T├¬n nh├ón vß║¡t d├ái 3ΓÇô16 k├╜ tß╗▒, chß╗ë gß╗ôm chß╗», sß╗æ, khoß║úng trß║»ng hoß║╖c dß║Ñu gß║ích d╞░ß╗¢i.");
    if (!nation) return setError("Vui l├▓ng chß╗ìn quß╗æc gia.");
    setBusy(true);
    try {
      await apiRequest("/api/characters", {
        method: "POST",
        body: JSON.stringify({ serverCode: server, nation, displayName: characterName.trim() }),
      });
      const detail = await apiRequest<{ character: CharacterDetail }>(`/api/characters/profile?serverCode=${encodeURIComponent(server)}`);
      setProfile(detail.character);
      setStep("complete");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â tß║ío nh├ón vß║¡t.");
    } finally {
      setBusy(false);
    }
  }

  async function renameCharacter() {
    setError("");
    if (!/^[\p{L}\p{N}_ ]{3,16}$/u.test(renameName.trim())) {
      setError("T├¬n mß╗¢i d├ái 3ΓÇô16 k├╜ tß╗▒, chß╗ë gß╗ôm chß╗», sß╗æ, khoß║úng trß║»ng hoß║╖c dß║Ñu gß║ích d╞░ß╗¢i.");
      return;
    }
    setBusy(true);
    try {
      await apiRequest("/api/characters/rename", {
        method: "POST",
        body: JSON.stringify({ serverCode: server, displayName: renameName.trim() }),
      });
      const detail = await apiRequest<{ character: CharacterDetail }>(`/api/characters/profile?serverCode=${encodeURIComponent(server)}`);
      setProfile(detail.character);
      setCharacterName(detail.character.displayName);
      setRenameName("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â ─æß╗òi t├¬n nh├ón vß║¡t.");
    } finally {
      setBusy(false);
    }
  }

  function confirmNation() {
    if (!nation) return setError("H├úy chß╗ìn mß╗Öt quß╗æc gia tr╞░ß╗¢c khi tiß║┐p tß╗Ñc.");
    setStep("character");
    setError("");
  }

  async function openHeroGallery() {
    setError("");
    setHeroesLoading(true);
    try {
      const [catalog, roster] = await Promise.all([
        apiRequest<{ heroes: HeroCatalogEntry[] }>("/api/heroes/catalog"),
        apiRequest<{ heroes: OwnedHero[] }>(`/api/heroes/roster?serverCode=${encodeURIComponent(server)}`),
      ]);
      setHeroCatalog(catalog.heroes);
      setOwnedHeroes(roster.heroes);
      setSelectedHeroId(null);
      setCompleteView("heroes");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â tß║úi danh t╞░ß╗¢ng.");
    } finally {
      setHeroesLoading(false);
    }
  }

  async function startTerritoryBattle(territoryCode: string) {
    setError("");
    setBattleBusy(true);
    try {
      const data = await apiRequest<{ battle: AutoBattleResult }>("/api/army-battles/start", {
        method: "POST",
        body: JSON.stringify({ serverCode: server, mode: "SIEGE", teamNo: selectedArmyNo, territoryCode }),
      });
      setBattle(toBattleState(data.battle));
      setCompleteView("battle");
      const world = await apiRequest<{ territories: WorldTerritory[]; controlCounts: {WEI:number;SHU:number;WU:number;QUN:number;NEUTRAL:number} }>(`/api/world/territories?serverCode=${encodeURIComponent(server)}`);
      setWorldTerritories(world.territories);
      setWorldControlCounts(world.controlCounts);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â bß║»t ─æß║ºu c├┤ng th├ánh.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function refreshBattleArmies() {
    const formation = await apiRequest<ArmyFormationResponse>(`/api/formation/armies?serverCode=${encodeURIComponent(server)}`);
    setArmies(formation.armies);
    setCharacterLevelForArmies(formation.characterLevel);
    setFormationRoster(formation.roster);
    setSelectedArmyNo((current) => formation.armies.some((army) => army.teamNo === current) ? current : 1);
  }

  async function openWorldMap() {
    setError("");
    setBattleBusy(true);
    try {
      const [data,ranking,events,offices] = await Promise.all([
        apiRequest<{ territories: WorldTerritory[]; controlCounts: {WEI:number;SHU:number;WU:number;QUN:number;NEUTRAL:number} }>(`/api/world/territories?serverCode=${encodeURIComponent(server)}`),
        apiRequest<NationRankingData>(`/api/world/nation-ranking?serverCode=${encodeURIComponent(server)}`),
        apiRequest<NationEventData>(`/api/world/nation-events?serverCode=${encodeURIComponent(server)}`),
        apiRequest<NationOfficeData>(`/api/world/nation-offices?serverCode=${encodeURIComponent(server)}`),
      ]);
      setWorldTerritories(data.territories);
      setWorldControlCounts(data.controlCounts);
      setNationRanking(ranking);
      setNationEvents(events);
      setNationOffices(offices);
      await refreshBattleArmies();
      setSelectedTerritoryCode(data.territories[0]?.code ?? "");
      setWorldMapZoom(1);
      setWorldMapPan({ x: 0, y: 0 });
      setCompleteView("world");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â tß║úi bß║ún ─æß╗ô thi├¬n hß║í.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function refreshQuests() {
    const data = await apiRequest<{ quests: QuestEntry[] }>(`/api/quests?serverCode=${encodeURIComponent(server)}`);
    setQuestEntries(data.quests);
  }

  async function openQuests() {
    setError("");
    setBattleBusy(true);
    try {
      await refreshQuests();
      setCompleteView("quests");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â tß║úi nhiß╗çm vß╗Ñ.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function claimQuest(questCode: string) {
    setError("");
    setBattleBusy(true);
    try {
      await apiRequest(`/api/quests/${encodeURIComponent(questCode)}/claim`, {
        method: "POST",
        body: JSON.stringify({ serverCode: server }),
      });
      await refreshQuests();
      const detail = await apiRequest<{ character: CharacterDetail }>(`/api/characters/profile?serverCode=${encodeURIComponent(server)}`);
      setProfile(detail.character);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â nhß║¡n th╞░ß╗ƒng nhiß╗çm vß╗Ñ.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function refreshEquipment() {
    const data = await apiRequest<{ equipment: EquipmentEntry[]; smithingStones: number }>(`/api/equipment?serverCode=${encodeURIComponent(server)}`);
    setEquipmentEntries(data.equipment);
    setSmithingStones(data.smithingStones);
  }

  async function openEquipment() {
    setError("");
    setBattleBusy(true);
    try {
      await refreshEquipment();
      setCompleteView("equipment");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â tß║úi trang bß╗ï.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function changeEquipment(equipmentId: string, equipped: boolean) {
    setError("");
    setBattleBusy(true);
    try {
      await apiRequest("/api/equipment/equip", {
        method: "POST",
        body: JSON.stringify({ serverCode: server, equipmentId, equipped }),
      });
      await refreshEquipment();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â thay ─æß╗òi trang bß╗ï.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function enhanceEquipment(equipmentId: string) {
    setError("");
    setBattleBusy(true);
    try {
      await apiRequest("/api/equipment/enhance", {
        method: "POST",
        body: JSON.stringify({ serverCode: server, equipmentId }),
      });
      await refreshEquipment();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â c╞░ß╗¥ng h├│a trang bß╗ï.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function openFormation() {
    setError("");
    setBattleBusy(true);
    try {
      const data = await apiRequest<ArmyFormationResponse>(`/api/formation/armies?serverCode=${encodeURIComponent(server)}`);
      setArmies(data.armies);
      setCharacterLevelForArmies(data.characterLevel);
      setSelectedArmyNo((current) => data.armies.some((army) => army.teamNo === current) ? current : 1);
      setFormationRoster(data.roster);
      setCompleteView("formation");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â tß║úi ─æß╗Öi h├¼nh.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function refreshArmies() {
    const data = await apiRequest<ArmyFormationResponse>(`/api/formation/armies?serverCode=${encodeURIComponent(server)}`);
    setArmies(data.armies);
    setCharacterLevelForArmies(data.characterLevel);
    setFormationRoster(data.roster);
  }

  async function assignFormation(slot: number, heroInstanceId: string) {
    const army = armies.find((item) => item.teamNo === selectedArmyNo);
    if (!army) return;
    setError("");
    setBattleBusy(true);
    try {
      await apiRequest("/api/formation/armies/assign", {
        method: "POST",
        body: JSON.stringify({ serverCode: server, teamNo: selectedArmyNo, formationType: army.formationType, slot, heroInstanceId: heroInstanceId || null }),
      });
      await refreshArmies();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â cß║¡p nhß║¡t ─æß╗Öi h├¼nh.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function changeArmyFormation(formationType: "ODD" | "EVEN") {
    setError("");
    setBattleBusy(true);
    try {
      await apiRequest("/api/formation/armies/type", {
        method: "POST",
        body: JSON.stringify({ serverCode: server, teamNo: selectedArmyNo, formationType }),
      });
      await refreshArmies();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â ─æß╗òi kiß╗âu bß╗æ trß║¡n.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function openCampaign() {
    setError("");
    setBattleBusy(true);
    try {
      const data = await apiRequest<{ stages: CampaignStage[] }>(`/api/campaign/stages?serverCode=${encodeURIComponent(server)}`);
      await refreshBattleArmies();
      setCampaignStages(data.stages);
      const firstAvailable = data.stages.find((stage) => stage.unlocked && !stage.cleared) ?? data.stages.find((stage) => stage.unlocked);
      if (firstAvailable) setSelectedStageCode(firstAvailable.code);
      setCompleteView("campaign");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â tß║úi chiß║┐n dß╗ïch.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function startBattle() {
    setError("");
    setBattleBusy(true);
    try {
      const data = await apiRequest<{ battle: AutoBattleResult }>("/api/army-battles/start", {
        method: "POST",
        body: JSON.stringify({ serverCode: server, mode: "CAMPAIGN", teamNo: selectedArmyNo, stageCode: selectedStageCode }),
      });
      setBattle(toBattleState(data.battle));
      setCompleteView("battle");
      await refreshNotifications();
      if (data.battle.mode === "CAMPAIGN" && data.battle.status === "VICTORY") {
        const detail = await apiRequest<{ character: CharacterDetail }>(`/api/characters/profile?serverCode=${encodeURIComponent(server)}`);
        setProfile(detail.character);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â bß║»t ─æß║ºu trß║¡n chiß║┐n.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function refreshNotifications() {
    const data = await apiRequest<{ notifications: NotificationEntry[]; unreadCount: number }>("/api/notifications?serverCode=" + encodeURIComponent(server));
    setNotifications(data.notifications);
    setUnreadNotificationCount(data.unreadCount);
  }

  async function openNotifications() {
    setError("");
    setBattleBusy(true);
    try {
      await refreshNotifications();
      setCompleteView("notifications");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â tß║úi hß╗Öp th╞░ th├┤ng b├ío.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function markNotificationRead(notificationId: string) {
    try {
      await apiRequest("/api/notifications/" + encodeURIComponent(notificationId) + "/read", { method: "POST", body: JSON.stringify({ serverCode: server }) });
      await refreshNotifications();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â cß║¡p nhß║¡t th├┤ng b├ío.");
    }
  }

  async function markAllNotificationsRead() {
    try {
      await apiRequest("/api/notifications/read-all", { method: "POST", body: JSON.stringify({ serverCode: server }) });
      await refreshNotifications();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â ─æ├ính dß║Ñu ─æ├ú ─æß╗ìc.");
    }
  }

  async function openNotificationBattle(notification: NotificationEntry) {
    await markNotificationRead(notification.id);
    if (!notification.payload?.battleId) return;
    setBattleBusy(true);
    try {
      const data = await apiRequest<{ battles: BattleHistoryEntry[] }>("/api/army-battles/history?serverCode=" + encodeURIComponent(server));
      setBattleHistory(data.battles);
      const entry = data.battles.find((item) => item.battleId === notification.payload?.battleId);
      if (entry) { setBattle(toBattleState(entry.result)); setCompleteView("battle"); }
      else setCompleteView("history");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â mß╗ƒ lß║íi trß║¡n chiß║┐n.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function openBattleHistory() {
    setError("");
    setBattleBusy(true);
    try {
      const data = await apiRequest<{ battles: BattleHistoryEntry[] }>(`/api/army-battles/history?serverCode=${encodeURIComponent(server)}`);
      setBattleHistory(data.battles);
      setCompleteView("history");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â tß║úi lß╗ïch sß╗¡ chiß║┐n ─æß║Ñu.");
    } finally {
      setBattleBusy(false);
    }
  }

  function openHistoryBattle(entry: BattleHistoryEntry) {
    setBattle(toBattleState(entry.result));
    setCompleteView("battle");
  }

  async function openPvp() {
    setError("");
    setBattleBusy(true);
    try {
      const data = await apiRequest<{ opponents: PvPOpponent[] }>(`/api/army-battles/opponents?serverCode=${encodeURIComponent(server)}`);
      await refreshBattleArmies();
      setPvpOpponents(data.opponents);
      setCompleteView("pvp");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â tß║úi danh s├ích ─æß╗æi thß╗º.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function startPvpBattle(opponent: PvPOpponent) {
    setError("");
    setBattleBusy(true);
    try {
      const data = await apiRequest<{ battle: AutoBattleResult }>("/api/army-battles/start", {
        method: "POST",
        body: JSON.stringify({
          serverCode: server, mode: "PVP", teamNo: selectedArmyNo,
          defenderCharacterId: opponent.characterId, defenderTeamNo: opponent.teamNo,
        }),
      });
      setBattle(toBattleState(data.battle));
      setCompleteView("battle");
      await refreshNotifications();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â bß║»t ─æß║ºu ─æß╗æi chiß║┐n.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function attackBattle(actionType: "NORMAL" | "SKILL" = "NORMAL") {
    if (!battle || battle.status !== "ACTIVE") return;
    if (actionType === "SKILL" && (!battle.skill || battle.mana.current < battle.skill.cost)) return;
    setError("");
    setBattleBusy(true);
    try {
      const data = await apiRequest<{ battle: BattleState }>(`/api/battles/${battle.battleId}/attack`, { method: "POST", body: JSON.stringify({ actionType }) });
      setBattle(data.battle);
      if (data.battle.status !== "ACTIVE") {
        const detail = await apiRequest<{ character: CharacterDetail }>(`/api/characters/profile?serverCode=${encodeURIComponent(server)}`);
        setProfile(detail.character);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kh├┤ng thß╗â thß╗▒c hiß╗çn l╞░ß╗út ─æ├ính.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function resetDemo() {
    try { await apiRequest("/api/auth/logout", { method: "POST" }); } catch { /* local sign-out still proceeds */ }
    setStep("account"); setNation(null); setCharacterName(""); setEmail(""); setPassword(""); setAccountEmail(""); setProfile(null); setRenameName(""); setCompleteView("profile"); setHeroCatalog([]); setOwnedHeroes([]); setHeroNationFilter("ALL"); setHeroRarityFilter("ALL"); setHeroSearch(""); setSelectedHeroId(null); setError("");
  }

  return (
    <main className={`game-shell ${step === "complete" ? "game-shell-live" : ""}`}>
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      {step === "complete" && battleBusy && <div className="game-loading-overlay" role="status" aria-live="polite">
        <span className="game-loading-seal">ΦÅ»</span>
        <strong>─ÉANG ─ÉIß╗ÇU H├ÇNH THI├èN Hß║á</strong>
        <small>─Éang ─æß╗ông bß╗Ö dß╗» liß╗çu vß╗¢i m├íy chß╗º ┬╖ Vui l├▓ng chß╗¥</small>
        <i />
      </div>}
      <header className="site-header">
        <a className="wordmark" href="#" onClick={(event) => { event.preventDefault(); resetDemo(); }}>
          <span className="wordmark-seal">ΦÅ»</span><span><strong>HOA LINH</strong><small>TAM QUß╗ÉC TRUYß╗ÇN Kß╗▓</small></span>
        </a>
        <div className="header-right"><span className="realm-label">THI├èN Hß║á ┬╖ Vß║áN THß║╛</span><span className="api-indicator"><i />{apiStatus}</span></div>
      </header>

      {step === "complete" && <>
        <section className="game-hud">
          <div className="game-hud-player"><span className="hud-avatar">{profile?.displayName?.slice(0,1) ?? "σ░ç"}</span><div><small>MINH CHß╗ª</small><strong>{profile?.displayName ?? characterName ?? "Minh Chß╗º"}</strong><span>{nations.find((item) => item.code === profile?.nation)?.name ?? selectedNation?.name ?? "Ch╞░a r├╡ quß╗æc gia"} ┬╖ {profile?.serverName ?? serverName}</span></div></div>
          <div className="game-hud-stat"><small>Cß║ñP ─Éß╗ÿ</small><strong>{profile?.level ?? 1}</strong></div>
          <div className="game-hud-stat"><small>KINH NGHIß╗åM</small><strong>{(profile?.experience ?? 0).toLocaleString("vi-VN")} <i>EXP</i></strong></div>
          <div className="game-hud-status"><i/> THß║╛ GIß╗ÜI ─ÉANG Vß║¼N H├ÇNH</div>
        </section>
        <nav className="game-world-dock" aria-label="Lß╗æi tß║»t thß║┐ giß╗¢i">
          <button className={completeView === "profile" ? "active" : ""} onClick={() => setCompleteView("profile")}><span>Γîé</span><small>Th├ánh</small></button>
          <button className={completeView === "world" ? "active" : ""} onClick={openWorldMap}><span>σ£░</span><small>Thi├¬n hß║í</small></button>
          <button className={completeView === "heroes" ? "active" : ""} onClick={openHeroGallery}><span>σ░ç</span><small>Danh t╞░ß╗¢ng</small></button>
          <button className={completeView === "formation" ? "active" : ""} onClick={openFormation}><span>ΘÖú</span><small>Bß╗æ trß║¡n</small></button>
          <button className={completeView === "campaign" ? "active" : ""} onClick={openCampaign}><span>ΓÜö</span><small>Xuß║Ñt chinh</small></button>
          <button className={completeView === "quests" ? "active" : ""} onClick={openQuests}><span>Σ╗ñ</span><small>Nhiß╗çm vß╗Ñ</small></button>
          <button className={completeView === "notifications" ? "active" : ""} onClick={openNotifications} aria-label="Hß╗Öp th╞░ th├┤ng b├ío"><span>Θê┤</span><small>Th├┤ng b├ío</small>{unreadNotificationCount > 0 && <i className="notification-dock-count">{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</i>}</button>
          <button className={completeView === "inventory" ? "active" : ""} onClick={() => setCompleteView("inventory")}><span>σ║½</span><small>Qu├ón nhu</small></button>
          <button onClick={resetDemo}><span>Γå¬</span><small>Tho├ít</small></button>
        </nav>
      </>}

      {step !== "complete" && <section className="intro">
        <p className="kicker">THI├èN Hß║á PH├éN TRANH ┬╖ ANH H├ÖNG XUß║ñT THß║╛</p>
        <h1>Viß║┐t n├¬n <em>─æß║íi nghiß╗çp</em><br />giß╗»a thß╗¥i loß║ín thß║┐</h1>
        <p className="intro-copy">Mß╗Öt lß╗▒a chß╗ìn h├┤m nay, mß╗Öt c╞í nghiß╗çp l╞░u danh hß║¡u thß║┐.</p>
      </section>}

      <section className={`onboarding-panel ${step === "complete" ? "player-world-panel" : ""}`}>
        {step !== "complete" && <div className="panel-heading">
          <div><span className="section-kicker">KHß╗₧I Tß║áO H├ÇNH TR├îNH</span><h2>B╞░ß╗¢c v├áo thi├¬n hß║í</h2></div>
          <span className="step-count">{`0${stepIndex + 1} / 04`}</span>
        </div>}

        {step !== "complete" && <div className="stepper">
          {steps.map((item, index) => <div className={`step-node ${index <= stepIndex ? "active" : ""} ${index === stepIndex ? "current" : ""}`} key={item.id}>
            <span>{index < stepIndex ? "Γ£ô" : `0${index + 1}`}</span><small>{item.label}</small>
          </div>)}
        </div>}

        {step === "account" && <div className="step-content account-layout">
          <div className="step-aside"><span className="aside-mark">σì╖Σ╕Ç</span><h3>Danh t├¡nh<br />cß╗ºa mß╗Öt<br /><em>minh chß╗º</em></h3><p>Khß╗ƒi ─æß║ºu bß║▒ng mß╗Öt t├ái khoß║ún. H├ánh tr├¼nh v├á th├ánh tß╗▒u cß╗ºa bß║ín sß║╜ ─æ╞░ß╗úc l╞░u giß╗» tß║íi tß╗½ng m├íy chß╗º.</p></div>
          <div className="form-area">
            <div className="tab-switch"><button className={accountMode === "register" ? "selected" : ""} onClick={() => setAccountMode("register")}>Tß║ío t├ái khoß║ún</button><button className={accountMode === "login" ? "selected" : ""} onClick={() => setAccountMode("login")}>─É─âng nhß║¡p</button></div>
            <label>Email t├ái khoß║ún<input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="minhchu@example.com" type="email" autoComplete="email" /></label>
            <label>Mß║¡t khß║⌐u<input value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Tß╗æi thiß╗âu 8 k├╜ tß╗▒" type="password" autoComplete={accountMode === "register" ? "new-password" : "current-password"} /></label>
            <p className="field-hint">T├ái khoß║ún ─æ╞░ß╗úc x├íc thß╗▒c v├á l╞░u tr├¬n m├íy chß╗º. Mß║¡t khß║⌐u ─æ╞░ß╗úc b─âm tr╞░ß╗¢c khi l╞░u trß╗».</p>
            {error && <p className="inline-error">{error}</p>}
            <button className="primary-button" disabled={busy} onClick={continueAccount}>{busy ? "─ÉANG Xß╗¼ L├¥..." : accountMode === "register" ? "Tß║áO T├ÇI KHOß║óN & TIß║╛P Tß╗ñC" : "─É─éNG NHß║¼P & TIß║╛P Tß╗ñC"} <span>Γåù</span></button>
          </div>
        </div>}

        {step === "server" && <div className="step-content">
          <p className="content-lead">Mß╗ùi m├íy chß╗º l├á mß╗Öt thß║┐ giß╗¢i ri├¬ng. Mß╗ùi t├ái khoß║ún chß╗ë c├│ mß╗Öt nh├ón vß║¡t tr├¬n mß╗Öt server, nh╞░ng c├│ thß╗â tß║ío nh├ón vß║¡t ─æß╗Öc lß║¡p ß╗ƒ c├íc server kh├íc.</p>
          {accountEmail && <p className="field-hint">─Éang ─æ─âng nhß║¡p: {accountEmail}</p>}
          {servers.map((item, index) => <div className={`server-card ${server === item.code ? "selected-server" : ""}`} role="button" tabIndex={item.status === "OPEN" ? 0 : -1} key={item.id} onClick={() => { if (item.status === "OPEN") { setServer(item.code); setServerName(item.name); } }} onKeyDown={(event) => { if (event.key === "Enter" && item.status === "OPEN") { setServer(item.code); setServerName(item.name); } }}>
            <div className="server-icon">{String(index + 1).padStart(2, "0")}</div><div className="server-info"><span className="server-tag">{item.status === "OPEN" ? "M├üY CHß╗ª KHAI Mß╗₧" : "M├üY CHß╗ª Bß║óO TR├î"}</span><h3>{item.name}</h3><p>Thß║┐ giß╗¢i ─æß╗Öc lß║¡p ┬╖ Nh├ón vß║¡t ri├¬ng theo m├íy chß╗º</p></div><div className="server-state"><i />{item.status === "OPEN" ? "─Éang mß╗ƒ" : "Bß║úo tr├¼"}</div><span className="radio-mark">{server === item.code ? "Γ£ô" : ""}</span>
          </div>)}
          {error && <p className="inline-error">{error}</p>}
          <div className="server-note"><span>Γôÿ</span><p>Danh s├ích m├íy chß╗º ─æ╞░ß╗úc tß║úi trß╗▒c tiß║┐p tß╗½ hß╗ç thß╗æng. Mß╗ùi t├ái khoß║ún chß╗ë c├│ mß╗Öt nh├ón vß║¡t tr├¬n mß╗ùi m├íy chß╗º.</p></div>
          <div className="action-row"><button className="text-button" onClick={resetDemo}>─É─âng xuß║Ñt</button><button className="primary-button compact" disabled={busy || !servers.some((item) => item.code === server && item.status === "OPEN")} onClick={continueServer}>{busy ? "─ÉANG KIß╗éM TRA..." : "CHß╗îN M├üY CHß╗ª"} <span>Γåù</span></button></div>
        </div>}

        {step === "nation" && <div className="step-content">
          <div className="nation-intro"><span className="section-kicker">THß║╛ CH├éN Vß║áC ┬╖ BA C├òI TRANH H├ÖNG</span><h3>Chß╗ìn mß╗Öt quß╗æc gia ─æß╗â phß╗Ñng sß╗▒</h3><p>Quß╗æc gia quyß║┐t ─æß╗ïnh phe ph├íi cß╗ºa nh├ón vß║¡t trong cuß╗Öc chiß║┐n thi├¬n hß║í.</p></div>
          <div className="nation-grid">
            {nations.map((item) => <button key={item.code} className={`nation-card ${item.tone} ${nation === item.code ? "chosen" : ""}`} onClick={() => { setNation(item.code); setError(""); }}>
              <span className="nation-emblem">{item.emblem}</span><span className="nation-subtitle">{item.title}</span><strong>{item.name}</strong><span className="nation-motto">{item.motto}</span><span className="nation-description">{item.description}</span><span className="nation-select">{nation === item.code ? "─É├â CHß╗îN Γ£ô" : "CHß╗îN QUß╗ÉC GIA"}</span>
            </button>)}
          </div>
          <div className="nation-warning"><span>ΓÜæ</span><p><strong>Quß╗æc gia ─æ╞░ß╗úc kh├│a sau khi tß║ío nh├ón vß║¡t.</strong> Kh├┤ng thß╗â ─æß╗òi quß╗æc gia vß╗ü sau. Hß╗ç thß╗æng sß║╜ theo d├╡i d├ón sß╗æ tß╗½ng phe v├á c├│ thß╗â ├íp dß╗Ñng c╞í chß║┐ hß╗ù trß╗ú phe yß║┐u, nh╞░ng kh├┤ng ─æß║╖t quota cß╗⌐ng ß╗ƒ giai ─æoß║ín ─æß║ºu.</p></div>
          {error && <p className="inline-error">{error}</p>}
          <div className="action-row"><button className="text-button" onClick={() => setStep("server")}>ΓåÉ Quay lß║íi</button><button className="primary-button compact" disabled={!nation} onClick={confirmNation}>X├üC NHß║¼N QUß╗ÉC GIA <span>Γåù</span></button></div>
        </div>}

        

        

        {step === "character" && <div className="step-content character-layout">
          <div className="portrait-preview"><div className="portrait-ring"><span>σ░ç</span></div><small>CH├éN DUNG MINH CHß╗ª</small><p>H├¼nh ─æß║íi diß╗çn c├│ thß╗â thay ─æß╗òi trong tr├▓ ch╞íi.</p></div>
          <div className="form-area character-form">
            <span className="section-kicker">M├üY CHß╗ª ┬╖ {serverName} ┬╖ QUß╗ÉC GIA ─É├â CHß╗îN: {selectedNation?.name ?? "ΓÇö"}</span><h3>─Éß║╖t danh x╞░ng</h3><p className="content-lead">T├¬n n├áy sß║╜ xuß║Ñt hiß╗çn trong bß║úng xß║┐p hß║íng, chiß║┐n tr╞░ß╗¥ng v├á c├íc hoß║ít ─æß╗Öng quß╗æc gia. Mß╗ùi t├ái khoß║ún chß╗ë c├│ mß╗Öt nh├ón vß║¡t tr├¬n server n├áy.</p>
            <label>T├¬n nh├ón vß║¡t<input value={characterName} onChange={(event) => setCharacterName(event.target.value)} maxLength={16} placeholder="Nhß║¡p danh x╞░ng cß╗ºa bß║ín" /></label>
            <div className="name-counter">{characterName.length}/16 k├╜ tß╗▒ ┬╖ Tß╗æi thiß╗âu 3 k├╜ tß╗▒</div>
            {error && <p className="inline-error">{error}</p>}
            <div className="action-row"><button className="text-button" onClick={() => setStep("nation")}>ΓåÉ Quay lß║íi</button><button className="primary-button compact" disabled={busy} onClick={continueCharacter}>{busy ? "─ÉANG Tß║áO..." : "Tß║áO NH├éN Vß║¼T"} <span>Γåù</span></button></div>
          </div>
        </div>}



        {step === "complete" && completeView === "profile" && <div className="step-content complete-state player-capital-screen">
          <div className="capital-scene-wrap">
            <GameScene onNavigate={(destination) => { if (destination === "heroes") void openHeroGallery(); else if (destination === "formation") void openFormation(); else if (destination === "campaign") void openCampaign(); else if (destination === "world") void openWorldMap(); else if (destination === "equipment") void openEquipment(); else if (destination === "quests") void openQuests(); else if (destination === "pvp") void openPvp(); else if (destination === "history") void openBattleHistory(); else setCompleteView("inventory"); }}/>
            <div className="capital-scene-overlay"><span className="section-kicker">HOA LINH ┬╖ {profile?.serverName ?? serverName}</span><strong>{profile?.displayName ?? characterName ?? "MINH CHß╗ª"} ┬╖ {nations.find((item) => item.code === profile?.nation)?.name ?? selectedNation?.name ?? "THI├èN Hß║á"}</strong><small>Chß╗ìn c├┤ng tr├¼nh ─æß╗â ─æiß╗üu h├ánh c╞í nghiß╗çp ┬╖ Chß╗ìn cß╗òng th├ánh ─æß╗â xuß║Ñt chinh</small></div>
            <div className="capital-player-status"><span>Cß║ñP {profile?.level ?? 1}</span><strong>{(profile?.experience ?? 0).toLocaleString("vi-VN")} EXP</strong><i>ΓùÅ THß║╛ GIß╗ÜI TRß╗░C TUYß║╛N</i></div>
          </div>
        </div>}

        {step === "complete" && completeView === "inventory" && <div className="step-content inventory-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">QU├éN NHU ┬╖ KHO T├ÇNG</span><h3>T├║i Qu├ón Nhu</h3><p>Vß║¡t phß║⌐m v├á t├ái nguy├¬n hiß╗çn c├│ cß╗ºa nh├ón vß║¡t. Sß╗æ l╞░ß╗úng ─æ╞░ß╗úc lß║Ñy trß╗▒c tiß║┐p tß╗½ hß╗ô s╞í m├íy chß╗º.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>ΓåÉ Th├ánh tr├¼</button>
          </div>
          <div className="inventory-overview">
            <div><span>Cß║ñP ─Éß╗ÿ</span><strong>{profile?.level ?? 1}</strong></div>
            <div><span>KINH NGHIß╗åM</span><strong>{(profile?.experience ?? 0).toLocaleString("vi-VN")}</strong></div>
            <div><span>Vß║¼T PHß║¿M</span><strong>{profile?.inventory.reduce((sum,item)=>sum+item.quantity,0) ?? 0}</strong></div>
          </div>
          {profile?.inventory.length ? <div className="inventory-grid">{profile.inventory.map((item) => <article className="inventory-item" key={item.code}>
            <span className="inventory-item-icon">{item.code === "RENAME_SCROLL" ? "Σ╗ñ" : item.code.slice(0,1)}</span>
            <div><small>{item.code}</small><strong>{item.name}</strong></div>
            <b>├ù{item.quantity}</b>
          </article>)}</div> : <div className="hero-empty-state"><span className="hero-empty-seal">σ║½</span><h4>Kho qu├ón nhu ─æang trß╗æng</h4><p>Vß║¡t phß║⌐m nhß║¡n ─æ╞░ß╗úc tß╗½ hoß║ít ─æß╗Öng sß║╜ xuß║Ñt hiß╗çn tß║íi ─æ├óy.</p></div>}
          <div className="inventory-note">Dß╗» liß╗çu kho ─æ╞░ß╗úc ─æß╗ông bß╗Ö tß╗½ m├íy chß╗º. Giao dß╗ïch cß╗¡a h├áng v├á vß║¡t phß║⌐m ch╞░a c├│ API sß║╜ kh├┤ng hiß╗ân thß╗ï thao t├íc mua/b├ín giß║ú lß║¡p.</div>
        </div>}

        {step === "complete" && completeView === "heroes" && <div className="step-content hero-gallery">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">T├ÇNG KINH C├üC ┬╖ ANH H├ÖNG Hß╗ÿI Tß╗ñ</span><h3>Danh T╞░ß╗¢ng</h3><p>Tra cß╗⌐u danh mß╗Ñc t╞░ß╗¢ng v├á bß╗Ö s╞░u tß║¡p cß╗ºa nh├ón vß║¡t tß║íi {profile?.serverName ?? serverName}.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>ΓåÉ Hß╗ô s╞í nh├ón vß║¡t</button>
          </div>
          <div className="hero-filter-bar">
            <input value={heroSearch} onChange={(event) => setHeroSearch(event.target.value)} placeholder="T├¼m t├¬n hoß║╖c danh hiß╗çu t╞░ß╗¢ng..." aria-label="T├¼m t╞░ß╗¢ng" />
            <select value={heroNationFilter} onChange={(event) => setHeroNationFilter(event.target.value as "ALL" | NationCode)} aria-label="Lß╗ìc quß╗æc gia">
              <option value="ALL">Tß║Ñt cß║ú quß╗æc gia</option><option value="WEI">Ngß╗Ñy</option><option value="SHU">Thß╗Ñc</option><option value="WU">Ng├┤</option><option value="QUN">Quß║ºn</option>
            </select>
            <select value={heroRarityFilter} onChange={(event) => setHeroRarityFilter(event.target.value)} aria-label="Lß╗ìc phß║⌐m chß║Ñt">
              <option value="ALL">Tß║Ñt cß║ú phß║⌐m chß║Ñt</option>
              {[...new Set(heroCatalog.map((hero) => hero.rarity))].sort().map((rarity) => <option key={rarity} value={rarity}>{rarity}</option>)}
            </select>
          </div>
          <div className="hero-gallery-meta"><span>{heroCatalog.length} danh t╞░ß╗¢ng trong danh mß╗Ñc</span><span>{ownedHeroes.length} t╞░ß╗¢ng ─æang sß╗ƒ hß╗»u</span></div>
          {heroCatalog.length === 0 ? <div className="hero-empty-state"><span className="hero-empty-seal">σ░ç</span><h4>Danh s├ích t╞░ß╗¢ng ─æang ─æ╞░ß╗úc chuß║⌐n bß╗ï</h4><p>Khung Danh T╞░ß╗¢ng ─æ├ú kß║┐t nß╗æi vß╗¢i m├íy chß╗º. Nß╗Öi dung t╞░ß╗¢ng sß║╜ xuß║Ñt hiß╗çn sau khi danh mß╗Ñc nh├ón vß║¡t, phß║⌐m chß║Ñt, chß╗ë sß╗æ v├á kß╗╣ n─âng ─æ╞░ß╗úc duyß╗çt v├á ─æ╞░a v├áo dß╗» liß╗çu game.</p><small>Bß╗ÿ S╞»U Tß║¼P HIß╗åN Tß║áI ┬╖ {ownedHeroes.length} T╞»ß╗ÜNG</small></div> : <div className="hero-gallery-layout">
            <div className="hero-card-grid">
              {heroCatalog.filter((hero) => (heroNationFilter === "ALL" || hero.nation === heroNationFilter) && (heroRarityFilter === "ALL" || hero.rarity === heroRarityFilter) && `${hero.name} ${hero.title}`.toLocaleLowerCase().includes(heroSearch.trim().toLocaleLowerCase())).map((hero) => <button key={hero.id} className={`hero-card ${selectedHeroId === hero.id ? "selected" : ""}`} onClick={() => setSelectedHeroId(hero.id)}>
                <span className={`hero-card-seal ${hero.nation.toLowerCase()}`}>{hero.name.slice(0, 1)}</span><span className="hero-card-rarity">{hero.rarity}</span><strong>{hero.name}</strong><small>{hero.title || "Danh t╞░ß╗¢ng"}</small><span className="hero-card-tags">{nations.find((item) => item.code === hero.nation)?.name ?? hero.nation} ┬╖ {hero.role}</span><span className="hero-card-owned">{ownedHeroes.some((owned) => owned.heroId === hero.id) ? "─É├â Sß╗₧ Hß╗«U" : "DANH Mß╗ñC"}</span>
              </button>)}
            </div>
            {selectedHeroId && (() => { const hero = heroCatalog.find((item) => item.id === selectedHeroId); if (!hero) return null; const owned = ownedHeroes.find((item) => item.heroId === hero.id); return <aside className="hero-detail-panel">
              <div className={`hero-detail-seal ${hero.nation.toLowerCase()}`}>{hero.name.slice(0, 1)}</div><span className="section-kicker">Hß╗Æ S╞á DANH T╞»ß╗ÜNG</span><h4>{hero.name}</h4><p className="hero-detail-title">{hero.title}</p><div className="hero-detail-tags">{nations.find((item) => item.code === hero.nation)?.name ?? hero.nation} ┬╖ {hero.rarity} ┬╖ {hero.role}</div>
              <div className="hero-stat-grid"><div><span>Sinh lß╗▒c</span><strong>{hero.baseStats.hp.toLocaleString("vi-VN")}</strong></div><div><span>C├┤ng k├¡ch</span><strong>{hero.baseStats.attack.toLocaleString("vi-VN")}</strong></div><div><span>Ph├▓ng ngß╗▒</span><strong>{hero.baseStats.defense.toLocaleString("vi-VN")}</strong></div><div><span>Tß╗æc ─æß╗Ö</span><strong>{hero.baseStats.speed.toLocaleString("vi-VN")}</strong></div></div>
              <h5>Kß╗╣ n─âng</h5>{hero.skills.length ? <div className="hero-skill-list">{hero.skills.map((skill) => <div key={skill.code}><strong>{skill.name}</strong><small>{skill.type} ┬╖ Mß╗ƒ kh├│a cß║Ñp {skill.unlockLevel}</small><p>{skill.description}</p></div>)}</div> : <p className="hero-no-skills">Ch╞░a c├│ dß╗» liß╗çu kß╗╣ n─âng.</p>}
              <div className="hero-ownership">{owned ? `─ÉANG Sß╗₧ Hß╗«U ┬╖ Cß║ñP ${owned.level} ┬╖ ${owned.stars} SAO` : "CH╞»A Sß╗₧ Hß╗«U"}</div>
            </aside>; })()}
          </div>}
          {heroCatalog.length > 0 && heroCatalog.filter((hero) => (heroNationFilter === "ALL" || hero.nation === heroNationFilter) && (heroRarityFilter === "ALL" || hero.rarity === heroRarityFilter) && `${hero.name} ${hero.title}`.toLocaleLowerCase().includes(heroSearch.trim().toLocaleLowerCase())).length === 0 && <p className="hero-no-results">Kh├┤ng t├¼m thß║Ñy danh t╞░ß╗¢ng ph├╣ hß╗úp vß╗¢i bß╗Ö lß╗ìc.</p>}
          {error && <p className="inline-error">{error}</p>}
        </div>}



        {step === "complete" && completeView === "world" && <div className="step-content world-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">THI├èN Hß║á ┬╖ C╞»╞áNG Vß╗░C</span><h3>Bß║ún ─Éß╗ô Tam Quß╗æc</h3><p>L├únh thß╗ò ─æ╞░ß╗úc l╞░u ─æß╗Öc lß║¡p tr├¬n tß╗½ng m├íy chß╗º. Chß╗º th├ánh duy tr├¼ li├¬n tß╗Ñc, kh├┤ng tß╗▒ ─æß║╖t lß║íi theo ng├áy; trß║¡n c├┤ng th├ánh bß╗Å dß╗ƒ tß╗▒ kß║┐t th├║c sau 30 ph├║t kh├┤ng thao t├íc.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>ΓåÉ Hß╗ô s╞í nh├ón vß║¡t</button>
          </div>
          <div className="world-control-summary">
            <div className="wei"><span>NGß╗ñY</span><strong>{worldControlCounts.WEI}</strong><small>TH├ÇNH TR├î</small></div>
            <div className="shu"><span>THß╗ñC</span><strong>{worldControlCounts.SHU}</strong><small>TH├ÇNH TR├î</small></div>
            <div className="wu"><span>NG├ö</span><strong>{worldControlCounts.WU}</strong><small>TH├ÇNH TR├î</small></div>
            <div className="qun"><span>QUß║ªN</span><strong>{worldControlCounts.QUN}</strong><small>TH├ÇNH TR├î</small></div>
            <div className="neutral"><span>TRUNG Lß║¼P</span><strong>{worldControlCounts.NEUTRAL}</strong><small>TH├ÇNH TR├î</small></div>
          </div>
          <div className={`world-map-board world-map-board-phaser ${worldMapDragging ? "is-dragging" : ""}`} onPointerDown={beginWorldMapPan} onPointerMove={moveWorldMapPan} onPointerUp={endWorldMapPan} onPointerCancel={endWorldMapPan} onWheel={(event) => {
            event.preventDefault();
            setWorldMapZoom((zoom) => Math.max(1, Math.min(1.5, Number((zoom + (event.deltaY < 0 ? 0.05 : -0.05)).toFixed(2)))));
          }}>
            <div className="world-map-zoom-layer" style={{ transform: "translate(" + worldMapPan.x + "px, " + worldMapPan.y + "px) scale(" + worldMapZoom + ")" }}>
              <PhaserWorldMap territories={worldTerritories} selectedCode={selectedTerritoryCode} />
              <span className="world-map-label north">Bß║«C Cß║óNH</span><span className="world-map-label center">TRUNG NGUY├èN</span><span className="world-map-label south">GIANG NAM</span>
              {worldTerritories.map((territory) => <button key={territory.code} type="button" aria-pressed={selectedTerritoryCode===territory.code} title={territory.name + " ┬╖ " + (territory.ownerNation ?? "Trung lß║¡p")} className={`territory-node ${territory.ownerNation?.toLowerCase() ?? "neutral"} ${selectedTerritoryCode===territory.code?"selected":""}`} style={{left:territory.mapX+"%",top:territory.mapY+"%"}} onClick={()=>setSelectedTerritoryCode(territory.code)}>
                <span>{territory.ownerNation==="WEI"?"Θ¡Å":territory.ownerNation==="SHU"?"Φ£Ç":territory.ownerNation==="WU"?"σÉ│":territory.ownerNation==="QUN"?"τ╛ñ":"σƒÄ"}</span><strong>{territory.name}</strong>
              </button>)}
            </div>
            <div className="world-map-zoom-controls" role="group" aria-label="─Éiß╗üu khiß╗ân tß╗╖ lß╗ç bß║ún ─æß╗ô">
              <button type="button" aria-label="Ph├│ng to bß║ún ─æß╗ô" title="Ph├│ng to" disabled={worldMapZoom >= 1.5} onClick={() => setWorldMapZoom((zoom) => Math.min(1.5, Number((zoom + 0.1).toFixed(2))))}>+</button>
              <span aria-live="polite">{Math.round(worldMapZoom * 100)}%</span>
              <button type="button" aria-label="Thu nhß╗Å bß║ún ─æß╗ô" title="Thu nhß╗Å" disabled={worldMapZoom <= 1} onClick={() => setWorldMapZoom((zoom) => Math.max(1, Number((zoom - 0.1).toFixed(2))))}>ΓêÆ</button>
              <button type="button" aria-label="─Éß║╖t lß║íi tß╗╖ lß╗ç bß║ún ─æß╗ô" title="─Éß║╖t lß║íi" disabled={worldMapZoom === 1} onClick={() => { setWorldMapZoom(1); setWorldMapPan({ x: 0, y: 0 }); }}>Γå║</button>
            </div>
          </div>
          <div className="battle-team-selector"><label>─Éß╗ÿI XUß║ñT TRß║¼N<select value={selectedArmyNo} onChange={(event) => setSelectedArmyNo(Number(event.target.value))}>{armies.map((army) => <option key={army.teamNo} value={army.teamNo}>{army.teamName} ┬╖ {army.slots.filter((slot) => slot.hero).length}/3 t╞░ß╗¢ng</option>)}</select></label></div>
          {(() => { const selected=worldTerritories.find((item)=>item.code===selectedTerritoryCode); if(!selected)return null; const owner=nations.find((item)=>item.code===selected.ownerNation); return <div className="territory-detail">
            <div><span className="section-kicker">{selected.regionName}</span><h4>{selected.name}</h4><p>{selected.description}</p>
              <div className="territory-influence-list">
                {(["WEI","SHU","WU","QUN"] as const).map((nationCode)=> <div key={nationCode}><span>{nations.find((item)=>item.code===nationCode)?.name??nationCode}</span><div><i style={{width:`${Math.min(100,selected.influenceByNation[nationCode]/selected.captureThreshold*100)}%`}} /></div><strong>{selected.influenceByNation[nationCode]} / {selected.captureThreshold}</strong></div>)}
              </div>
            </div>
            <div className="territory-detail-owner"><span>CHß╗ª TH├ÇNH</span><strong className={selected.ownerNation?.toLowerCase()??"neutral"}>{owner?.name??"Trung lß║¡p"}</strong><small>{selected.ownerNation===profile?.nation?"L├únh thß╗ò thuß╗Öc quß╗æc gia cß╗ºa bß║ín":selected.ownerNation?"L├únh thß╗ò do quß╗æc gia kh├íc kiß╗âm so├ít":"Ch╞░a thuß╗Öc quyß╗ün kiß╗âm so├ít cß╗ºa quß╗æc gia n├áo"}</small>
              <small>Chiß║┐n thß║»ng c├┤ng th├ánh: +{selected.influenceReward} ß║únh h╞░ß╗ƒng ┬╖ Hß╗ôi l╞░ß╗út: {selected.attackCooldownSeconds} gi├óy</small>
              <button className="primary-button territory-attack-button" disabled={battleBusy || selected.ownerNation===profile?.nation || selected.playerCooldownSeconds>0} onClick={()=>startTerritoryBattle(selected.code)}>{selected.ownerNation===profile?.nation?"TH├ÇNH TR├î QUß╗ÉC GIA":selected.playerCooldownSeconds>0?`CHß╗£ ${selected.playerCooldownSeconds} GI├éY`:"C├öNG TH├ÇNH ┬╖ ΓÜö"}</button>
            </div>
          </div>; })()}
          {nationEvents && <section className="nation-events-panel">
            <div className="nation-ranking-heading"><div><span className="section-kicker">THß╗£I KHß║«C XUß║ñT QU├éN</span><h4>Lß╗ïch Quß╗æc Chiß║┐n</h4></div><span className="nation-event-nation">{nations.find((item)=>item.code===nationEvents.nation)?.name??nationEvents.nation}</span></div>
            <p className="nation-event-intro">Khung giß╗¥ ─æ╞░ß╗úc cß║Ñu h├¼nh ri├¬ng theo m├íy chß╗º v├á quß╗æc gia. Thß╗¥i gian hiß╗ân thß╗ï theo m├║i giß╗¥ cß╗ºa tß╗½ng lß╗ïch.</p>
            {nationEvents.events.map((event)=><article className="nation-event-card" key={event.code}>
              <div className="nation-event-card-heading"><strong>{event.name}</strong><span className={event.activeNow?"is-open":"is-closed"}>{event.activeNow?"─ÉANG Mß╗₧":"CH╞»A Mß╗₧"}</span></div>
              <p>{event.description}</p>
              {event.configuredWindows.length ? event.configuredWindows.map((window,index)=><div className="nation-event-window" key={`${window.eventCode}-${window.startTime}-${index}`}>
                <strong>{window.startTime} ΓÇô {window.endTime}</strong><span>{window.weekdays.length===7?"Hß║▒ng ng├áy":window.weekdays.join(" ┬╖ ")}</span><small>{window.timezone} ┬╖ Giß╗¥ hiß╗çn tß║íi: {window.localTime}</small>
              </div>) : <div className="nation-event-unconfigured">Ch╞░a thiß║┐t lß║¡p khung giß╗¥ cho quß╗æc gia n├áy tr├¬n m├íy chß╗º.</div>}
            </article>)}
            {!nationEvents.events.length && <p className="hero-no-results">Hiß╗çn ch╞░a c├│ hoß║ít ─æß╗Öng quß╗æc gia ─æ╞░ß╗úc k├¡ch hoß║ít.</p>}
          </section>}
          {nationOffices && <section className="nation-offices-panel">
            <div className="nation-ranking-heading"><div><span className="section-kicker">TRIß╗ÇU ─É├îNH ┬╖ QUß╗ÉC CH├ìNH</span><h4>Chß╗⌐c Quan Quß╗æc Gia</h4></div><span className="nation-event-nation">{nations.find((item)=>item.code===nationOffices.nation)?.name??nationOffices.nation}</span></div>
            <p className="nation-event-intro">Chß╗⌐c vß╗ï ─æ╞░ß╗úc quß║ún l├╜ ri├¬ng theo m├íy chß╗º v├á quß╗æc gia. Ng╞░ß╗¥i giß╗» chß╗⌐c, sß╗æ ghß║┐ v├á nhiß╗çm kß╗│ sß║╜ hiß╗ân thß╗ï theo dß╗» liß╗çu bß╗ò nhiß╗çm ch├¡nh thß╗⌐c.</p>
            {nationOffices.offices.length ? <div className="nation-office-list">{nationOffices.offices.map((office)=><article className="nation-office-card" key={office.code}>
              <div className="nation-office-heading"><strong>{office.name}</strong><span>{office.holders.length}/{office.maxSeats} ghß║┐</span></div>
              {office.description && <p>{office.description}</p>}
              {office.holders.length ? office.holders.map((holder)=><div className="nation-office-holder" key={holder.characterId}><strong>#{holder.seatNo} ┬╖ {holder.displayName}</strong><small>{holder.termEndsAt ? `Nhiß╗çm kß╗│ ─æß║┐n ${new Date(holder.termEndsAt).toLocaleString("vi-VN")}` : "Ch╞░a thiß║┐t lß║¡p ng├áy kß║┐t th├║c nhiß╗çm kß╗│"}</small></div>) : <div className="nation-event-unconfigured">Chß╗⌐c vß╗ï hiß╗çn ch╞░a c├│ ng╞░ß╗¥i ─æß║úm nhiß╗çm.</div>}
            </article>)}</div> : <div className="nation-event-unconfigured">Danh mß╗Ñc chß╗⌐c quan ch╞░a ─æ╞░ß╗úc thiß║┐t lß║¡p. Ch╞░a c├│ chß╗⌐c danh hoß║╖c nhiß╗çm kß╗│ n├áo ─æ╞░ß╗úc ├íp ─æß║╖t mß║╖c ─æß╗ïnh.</div>}
          </section>}
          {nationRanking && <section className="nation-ranking-panel">
            <div className="nation-ranking-heading"><div><span className="section-kicker">Bß║óNG C├öNG TRß║áNG</span><h4>H├áo Kiß╗çt Quß╗æc Gia</h4></div><div className="nation-my-rank"><small>THß╗¿ Hß║áNG Cß╗ªA Bß║áN</small><strong>{nationRanking.myRank ? `#${nationRanking.myRank}` : "ΓÇö"}</strong></div></div>
            <div className="nation-ranking-summary"><span>{nations.find((item)=>item.code===nationRanking.nation)?.name??nationRanking.nation}</span><strong>{nationRanking.myContribution.contribution_points} ─æiß╗âm c├┤ng trß║íng</strong><small>{nationRanking.myContribution.territory_victories} chiß║┐n thß║»ng c├┤ng th├ánh</small></div>
            {nationRanking.ranking.length ? <div className="nation-ranking-list">{nationRanking.ranking.map((item)=><div key={item.characterId} className={item.characterId===profile?.id?"self":""}><strong>#{item.rank}</strong><span>{item.displayName}</span><small>{item.territoryVictories} thß║»ng</small><b>{item.contributionPoints.toLocaleString("vi-VN")} ─æiß╗âm</b></div>)}</div> : <p className="hero-no-results">Ch╞░a c├│ chiß║┐n c├┤ng c├┤ng th├ánh trong quß╗æc gia.</p>}
          </section>}
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "quests" && <div className="step-content quest-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">C├öNG HU├éN ┬╖ H├ÇNH TR├îNH</span><h3>Nhiß╗çm Vß╗Ñ C├í Nh├ón</h3><p>Ho├án th├ánh c├íc cß╗Öt mß╗æc chiß║┐n ─æß║Ñu v├á ph├ít triß╗ân ─æß╗â nhß║¡n EXP c├╣ng nguy├¬n liß╗çu r├¿n.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>ΓåÉ Hß╗ô s╞í nh├ón vß║¡t</button>
          </div>
          <div className="quest-list">
            {questEntries.map((quest) => <article className={`quest-card ${quest.claimed ? "claimed" : quest.completed ? "completed" : ""}`} key={quest.code}>
              <div className="quest-card-copy"><span>{quest.claimed ? "─É├â NHß║¼N TH╞»ß╗₧NG" : quest.completed ? "HO├ÇN TH├ÇNH" : "─ÉANG TIß║╛N H├ÇNH"}</span><strong>{quest.title}</strong><p>{quest.description}</p></div>
              <div className="quest-progress"><div><span>TIß║╛N ─Éß╗ÿ</span><strong>{Math.min(quest.progress, quest.target)} / {quest.target}</strong></div><div className="quest-progress-track"><i style={{width:`${Math.min(100,quest.progress/quest.target*100)}%`}} /></div></div>
              <div className="quest-reward"><span>PHß║ªN TH╞»ß╗₧NG</span><strong>{quest.rewardExp} EXP ┬╖ {quest.rewardStones} ─É├í R├¿n</strong></div>
              <button className="primary-button quest-claim" disabled={battleBusy || !quest.completed || quest.claimed} onClick={() => claimQuest(quest.code)}>{quest.claimed ? "─É├â NHß║¼N" : quest.completed ? "NHß║¼N TH╞»ß╗₧NG" : "CH╞»A HO├ÇN TH├ÇNH"} <span>Γåù</span></button>
            </article>)}
          </div>
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "equipment" && <div className="step-content equipment-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">Bß║óO KH├ì ┬╖ R├êN LUYß╗åN</span><h3>Trang Bß╗ï Danh T╞░ß╗¢ng</h3><p>Trang bß╗ï nhß║¡n tß╗½ lß║ºn ─æß║ºu v╞░ß╗út c├íc ß║úi chiß║┐n dß╗ïch. C╞░ß╗¥ng h├│a t─âng th├¬m chß╗ë sß╗æ c╞í bß║ún cß╗ºa m├│n ─æß╗ô.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>ΓåÉ Hß╗ô s╞í nh├ón vß║¡t</button>
          </div>
          <div className="equipment-materials"><span>─É├ü R├êN</span><strong>{smithingStones}</strong><small>Mß╗ùi lß║ºn c╞░ß╗¥ng h├│a ti├¬u hao 1 vi├¬n ┬╖ Tß╗æi ─æa +10</small></div>
          <div className="equipment-list">
            {equipmentEntries.map((item) => <article className={`equipment-card ${item.instance_id ? "owned" : "unowned"}`} key={item.code}>
              <div className="equipment-card-heading"><span>{item.slot_code === "WEAPON" ? "V┼¿ KH├ì" : item.slot_code === "ARMOR" ? "GI├üP TRß╗ñ" : "PHß╗ñ KIß╗åN"}</span><strong>{item.name}</strong><small>{item.description}</small></div>
              <div className="equipment-stats"><span>HP +{item.hp_bonus}</span><span>C├┤ng +{item.attack_bonus}</span><span>Thß╗º +{item.defense_bonus}</span></div>
              {item.instance_id ? <>
                <div className="equipment-owned-status">{item.equipped_slot ? "─ÉANG TRANG Bß╗è" : "─ÉANG Cß║ñT GIß╗«"} ┬╖ C╞»ß╗£NG H├ôA +{item.enhancement_level ?? 0}</div>
                <div className="equipment-actions">
                  <button className="text-button" disabled={battleBusy} onClick={() => changeEquipment(item.instance_id!, !item.equipped_slot)}>{item.equipped_slot ? "TH├üO TRANG Bß╗è" : "TRANG Bß╗è"}</button>
                  <button className="text-button" disabled={battleBusy || smithingStones < 1 || (item.enhancement_level ?? 0) >= 10} onClick={() => enhanceEquipment(item.instance_id!)}>C╞»ß╗£NG H├ôA ┬╖ 1 ─É├ü R├êN</button>
                </div>
              </> : <div className="equipment-owned-status unavailable">CH╞»A Sß╗₧ Hß╗«U ┬╖ V╞»ß╗óT ß║óI ─Éß╗é NHß║¼N</div>}
            </article>)}
          </div>
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "formation" && <div className="step-content formation-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">BINH PH├üP ┬╖ Bß╗É TRß║¼N</span><h3>─Éß╗Öi H├¼nh Xuß║Ñt Chiß║┐n</h3><p>Mß╗ùi ─æß╗Öi c├│ tß╗æi ─æa 3 danh t╞░ß╗¢ng. Hai kiß╗âu bß╗æ trß║¡n sß╗¡ dß╗Ñng vß╗ï tr├¡ 1ΓÇô3ΓÇô5 hoß║╖c 2ΓÇô4ΓÇô6.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>ΓåÉ Hß╗ô s╞í nh├ón vß║¡t</button>
          </div>
          <div className="formation-team-tabs">
            {[1,2,3].map((teamNo) => {
              const unlocked = characterLevelForArmies >= (teamNo === 1 ? 1 : teamNo === 2 ? 14 : 36);
              const army = armies.find((item) => item.teamNo === teamNo);
              return <button key={teamNo} className={selectedArmyNo === teamNo ? "selected" : ""} disabled={!unlocked || battleBusy} onClick={() => setSelectedArmyNo(teamNo)}>
                ─Éß╗Öi {teamNo}{!unlocked ? ` ┬╖ Mß╗ƒ cß║Ñp ${teamNo === 2 ? 14 : 36}` : army ? "" : " ┬╖ Ch╞░a khß╗ƒi tß║ío"}
              </button>;
            })}
          </div>
          <div className="formation-type-toggle">
            <span>Kiß╗âu bß╗æ trß║¡n</span>
            <button className={armies.find((army) => army.teamNo === selectedArmyNo)?.formationType === "ODD" ? "selected" : ""} disabled={battleBusy} onClick={() => changeArmyFormation("ODD")}>1 ┬╖ 3 ┬╖ 5</button>
            <button className={armies.find((army) => army.teamNo === selectedArmyNo)?.formationType === "EVEN" ? "selected" : ""} disabled={battleBusy} onClick={() => changeArmyFormation("EVEN")}>2 ┬╖ 4 ┬╖ 6</button>
          </div>
          <div className="formation-board">
            {(armies.find((army) => army.teamNo === selectedArmyNo)?.slots ?? []).map((slot) => <div className={`formation-slot ${slot.hero ? "occupied" : ""} ${slot.active ? "" : "inactive"}`} key={slot.slot}>
              <span className="formation-slot-number">Vß╗è TR├ì {slot.slot}{slot.active ? "" : " ┬╖ KH├öNG K├ìCH HOß║áT"}</span>
              {slot.hero ? <><strong>{slot.hero.name}</strong><small>{slot.hero.title} ┬╖ Cß║Ñp {slot.hero.level} ┬╖ {slot.hero.stars} sao</small></> : <strong className="formation-empty">{slot.active ? "Ch╞░a bß╗æ tr├¡" : "Kh├┤ng sß╗¡ dß╗Ñng"}</strong>}
              <select aria-label={`Chß╗ìn t╞░ß╗¢ng vß╗ï tr├¡ ${slot.slot}`} value={slot.hero?.instanceId ?? ""} disabled={battleBusy || !slot.active} onChange={(event) => assignFormation(slot.slot, event.target.value)}>
                <option value="">-- Trß╗æng --</option>
                {formationRoster.map((hero) => <option key={hero.instanceId} value={hero.instanceId}>{hero.name} ┬╖ Cß║Ñp {hero.level}</option>)}
              </select>
            </div>)}
          </div>
          <p className="field-hint">─É├ú bß╗æ tr├¡ {(armies.find((army) => army.teamNo === selectedArmyNo)?.slots ?? []).filter((slot) => slot.hero).length}/3 vß╗ï tr├¡. Mß╗Öt t╞░ß╗¢ng kh├┤ng thß╗â nß║▒m trong nhiß╗üu ─æß╗Öi.</p>
          {formationRoster.length === 0 && <p className="hero-no-results">Bß║ín ch╞░a sß╗ƒ hß╗»u danh t╞░ß╗¢ng n├áo ─æß╗â bß╗æ tr├¡.</p>}
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "pvp" && <div className="step-content pvp-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">CHIß║╛N TR╞»ß╗£NG ┬╖ LI├èN QUß╗ÉC</span><h3>─Éß╗æi Chiß║┐n Ng╞░ß╗¥i Ch╞íi</h3><p>Chß╗ìn mß╗Öt ─æß╗Öi h├¼nh ─æang ─æ╞░ß╗úc bß╗æ tr├¡ bß╗ƒi nh├ón vß║¡t thuß╗Öc quß╗æc gia kh├íc tr├¬n c├╣ng m├íy chß╗º.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>ΓåÉ Hß╗ô s╞í nh├ón vß║¡t</button>
          </div>
          <div className="battle-team-selector"><label>─Éß╗ÿI XUß║ñT TRß║¼N<select value={selectedArmyNo} onChange={(event) => setSelectedArmyNo(Number(event.target.value))}>{armies.map((army) => <option key={army.teamNo} value={army.teamNo}>{army.teamName} ┬╖ {army.slots.filter((slot) => slot.hero).length}/3 t╞░ß╗¢ng</option>)}</select></label></div>
          {pvpOpponents.length ? <div className="pvp-opponent-list">{pvpOpponents.map((opponent) => <article className="pvp-opponent-card" key={`${opponent.characterId}-${opponent.teamNo}`}>
            <div><span className="section-kicker">{nations.find((item) => item.code === opponent.nation)?.name ?? opponent.nation} ┬╖ ─Éß╗ÿI {opponent.teamNo}</span><h4>{opponent.displayName}</h4><p>{opponent.teamName} ┬╖ {opponent.formationType === "ODD" ? "Trß║¡n h├¼nh lß║╗" : "Trß║¡n h├¼nh chß║╡n"} ┬╖ {opponent.heroCount}/3 t╞░ß╗¢ng</p></div>
            <button className="primary-button" disabled={battleBusy} onClick={() => startPvpBattle(opponent)}>{battleBusy ? "─ÉANG Xß╗¼ L├¥..." : "KHI├èU CHIß║╛N"} <span>ΓÜö</span></button>
          </article>)}</div> : <div className="hero-empty-state"><span className="hero-empty-seal">µê░</span><h4>Ch╞░a c├│ ─æß╗Öi h├¼nh ─æß╗æi thß╗º khß║ú dß╗Ñng</h4><p>─Éß╗æi thß╗º cß║ºn c├│ nh├ón vß║¡t ß╗ƒ quß╗æc gia kh├íc v├á ─æ├ú bß╗æ tr├¡ ├¡t nhß║Ñt mß╗Öt t╞░ß╗¢ng v├áo ─æß╗Öi h├¼nh.</p></div>}
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "campaign" && <div className="step-content campaign-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">CH╞»╞áNG I ┬╖ NGOß║áI ├ö HOA LINH</span><h3>Chiß║┐n Dß╗ïch</h3><p>Ho├án th├ánh tß╗½ng ß║úi ─æß╗â mß╗ƒ kh├│a chß║╖ng kß║┐ tiß║┐p v├á nhß║¡n EXP.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>ΓåÉ Hß╗ô s╞í nh├ón vß║¡t</button>
          </div>
          <div className="battle-team-selector"><label>─Éß╗ÿI XUß║ñT TRß║¼N<select value={selectedArmyNo} onChange={(event) => setSelectedArmyNo(Number(event.target.value))}>{armies.map((army) => <option key={army.teamNo} value={army.teamNo}>{army.teamName} ┬╖ {army.slots.filter((slot) => slot.hero).length}/3 t╞░ß╗¢ng</option>)}</select></label></div>
          <div className="campaign-stage-list">
          {campaignStages.map((stage, index) => <button key={stage.code} className={`campaign-stage ${stage.unlocked ? "unlocked" : "locked"} ${stage.cleared ? "cleared" : ""} ${selectedStageCode === stage.code ? "selected" : ""}`} disabled={!stage.unlocked || battleBusy} onClick={() => setSelectedStageCode(stage.code)}>
              <span className="campaign-stage-number">{String(index + 1).padStart(2, "0")}</span>
              <span className="campaign-stage-copy"><small>{stage.chapterName}</small><strong>{stage.name}</strong><span>{stage.description}</span><em>─Éß╗ïch: {stage.enemyName} ┬╖ Th╞░ß╗ƒng: {stage.rewardExp} EXP</em></span>
              <span className="campaign-stage-status">{stage.cleared ? "─É├â V╞»ß╗óT" : stage.unlocked ? "C├ô THß╗é V├ÇO" : "─É├â KH├ôA"}</span>
            </button>)}
          </div>
          {campaignStages.some((stage) => stage.unlocked) && <button className="primary-button battle-action" disabled={battleBusy || !campaignStages.find((stage) => stage.code === selectedStageCode)?.unlocked} onClick={startBattle}>{battleBusy ? "─ÉANG CHUß║¿N Bß╗è..." : "KHI├èU CHIß║╛N ß║óI ─É├â CHß╗îN"} <span>ΓÜö</span></button>}
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "notifications" && <div className="step-content notification-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">TIN Tß╗¿C ┬╖ CHIß║╛N Sß╗░ ┬╖ PHß║ªN TH╞»ß╗₧NG</span><h3>Hß╗Öp Th╞░ Thi├¬n Hß║í</h3><p>Th├┤ng b├ío kß║┐t quß║ú chiß║┐n ─æß║Ñu v├á phß║ºn th╞░ß╗ƒng ─æ╞░ß╗úc l╞░u tr├¬n m├íy chß╗º.</p></div>
            <div className="notification-heading-actions">
              {unreadNotificationCount > 0 && <button className="text-button" onClick={markAllNotificationsRead}>─É├üNH Dß║ñU Tß║ñT Cß║ó ─É├â ─Éß╗îC</button>}
              <button className="text-button" onClick={() => setCompleteView("profile")}>ΓåÉ Trß╗ƒ vß╗ü th├ánh tr├¼</button>
            </div>
          </div>
          {notifications.length > 0 ? <div className="notification-list">
            {notifications.map((item) => <article className={`notification-card ${item.readAt ? "read" : "unread"}`} key={item.id}>
              <span className="notification-seal">{item.type === "CAMPAIGN_REWARD" ? "σèƒ" : item.type === "SIEGE_RESULT" ? "σƒÄ" : item.type === "PVP_RESULT" ? "µê░" : "Σ╗ñ"}</span>
              <div className="notification-copy"><div><strong>{item.title}</strong>{!item.readAt && <i>CH╞»A ─Éß╗îC</i>}</div><p>{item.message}</p><small>{new Date(item.createdAt).toLocaleString("vi-VN")}</small></div>
              <button className="notification-open-button" onClick={() => openNotificationBattle(item)}>{item.payload?.battleId ? "XEM Kß║╛T QUß║ó" : item.readAt ? "─É├â ─Éß╗îC" : "─É├üNH Dß║ñU ─É├â ─Éß╗îC"}</button>
            </article>)}
          </div> : <div className="hero-empty-state"><span className="hero-empty-seal">Θê┤</span><h4>Hß╗Öp th╞░ ─æang trß╗æng</h4><p>Kß║┐t quß║ú chiß║┐n dß╗ïch, c├┤ng th├ánh v├á ─æß╗æi chiß║┐n sß║╜ ─æ╞░ß╗úc gß╗¡i vß╗ü ─æ├óy.</p></div>}
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "history" && <div className="step-content battle-history-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">CHIß║╛N TR╞»ß╗£NG ┬╖ Hß╗Æ S╞á GIAO TRANH</span><h3>Lß╗ïch Sß╗¡ Chiß║┐n ─Éß║Ñu</h3><p>30 trß║¡n gß║ºn nhß║Ñt m├á nh├ón vß║¡t cß╗ºa bß║ín tham gia, bao gß╗ôm cß║ú chiß║┐n dß╗ïch, c├┤ng th├ánh v├á ─æß╗æi chiß║┐n.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>ΓåÉ Hß╗ô s╞í nh├ón vß║¡t</button>
          </div>
          {battleHistory.length ? <div className="battle-history-list">{battleHistory.map((entry) => <article className="battle-history-card" key={entry.battleId}>
            <div><span className="section-kicker">{entry.mode === "CAMPAIGN" ? "CHIß║╛N Dß╗èCH" : entry.mode === "SIEGE" ? "C├öNG TH├ÇNH" : "PVP"} ┬╖ {new Date(entry.createdAt).toLocaleString("vi-VN")}</span><h4>{entry.result.name}</h4><p>{entry.status === "VICTORY" ? "Chiß║┐n thß║»ng" : entry.status === "DEFEAT" ? "Thß║Ñt bß║íi" : "H├▓a"} ┬╖ {entry.result.cycles} chu kß╗│ ┬╖ {entry.result.log.length} diß╗àn biß║┐n</p></div>
            <button className="primary-button" onClick={() => openHistoryBattle(entry)}>XEM NHß║¼T K├¥ <span>Γåù</span></button>
          </article>)}</div> : <div className="hero-empty-state"><span className="hero-empty-seal">Θîä</span><h4>Ch╞░a c├│ lß╗ïch sß╗¡ giao tranh</h4><p>Kß║┐t quß║ú nhß╗»ng trß║¡n tß╗▒ ─æß╗Öng ─æß║ºu ti├¬n sß║╜ ─æ╞░ß╗úc l╞░u tß║íi ─æ├óy ─æß╗â xem lß║íi.</p></div>}
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "battle" && battle && <div className="step-content battle-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">{battle.auto?.mode === "PVP" ? "CHIß║╛N TR╞»ß╗£NG ┬╖ LI├èN QUß╗ÉC" : battle.territoryCode ? "CHIß║╛N Dß╗èCH ┬╖ C├öNG TH├ÇNH" : "ß║óI ─Éß║ªU ┬╖ NGOß║áI ├ö HOA LINH"}</span><h3>{battle.auto?.mode === "PVP" ? "─Éß╗æi Chiß║┐n Ng╞░ß╗¥i Ch╞íi" : battle.territoryCode ? "C├┤ng Th├ánh Chiß║┐n" : "Chiß║┐n Tr╞░ß╗¥ng PvE"}</h3><p>{battle.auto ? "Chiß║┐n ─æß║Ñu tß╗▒ ─æß╗Öng ┬╖ Nhß║¡t k├╜ ─æ╞░ß╗úc m├íy chß╗º x├íc thß╗▒c v├á l╞░u lß║íi." : "Trß║¡n ─æ├ính theo l╞░ß╗út ┬╖ Kß║┐t quß║ú v├á t├ái nguy├¬n do m├íy chß╗º xß╗¡ l├╜."}</p></div>
            <button className="text-button" onClick={battle.auto?.mode === "PVP" ? openPvp : battle.territoryCode ? openWorldMap : openCampaign}>ΓåÉ {battle.auto?.mode === "PVP" ? "Danh s├ích ─æß╗æi thß╗º" : battle.territoryCode ? "Bß║ún ─æß╗ô thi├¬n hß║í" : "Danh s├ích chiß║┐n dß╗ïch"}</button>
          </div>
          {battle.auto ? (
            <section className="auto-battle-result">
              <div className="auto-battle-summary">
                <div><span className="section-kicker">Kß║╛T QUß║ó ┬╖ {battle.auto.mode === "CAMPAIGN" ? "CHIß║╛N Dß╗èCH" : battle.auto.mode === "SIEGE" ? "C├öNG TH├ÇNH" : "PVP"}</span><h4>{battle.auto.status === "VICTORY" ? "─Éß║íi thß║»ng" : battle.auto.status === "DEFEAT" ? "Thß║Ñt trß║¡n" : "Bß║Ñt ph├ón thß║»ng bß║íi"}</h4><p>{battle.auto.name} ┬╖ {battle.auto.cycles} chu kß╗│ h├ánh ─æß╗Öng</p></div>
                <div className="auto-battle-power"><span>CHIß║╛N Lß╗░C ─Éß╗ÿI TA</span><strong>{battle.auto.attackerPower.toLocaleString("vi-VN")}</strong><small>─Éß╗ÉI PH╞»╞áNG ┬╖ {battle.auto.defenderPower.toLocaleString("vi-VN")}</small></div>
              </div>
              <BattlefieldScene result={battle.auto} />
              <div className="auto-battle-result-footer"><p>{battle.auto.powerFormula}</p><button className="primary-button" onClick={battle.auto.mode === "SIEGE" ? openWorldMap : battle.auto.mode === "CAMPAIGN" ? openCampaign : () => setCompleteView("profile")}>{battle.auto.mode === "SIEGE" ? "TRß╗₧ Lß║áI Bß║óN ─Éß╗Æ" : battle.auto.mode === "CAMPAIGN" ? "TRß╗₧ Lß║áI CHIß║╛N Dß╗èCH" : "TRß╗₧ Lß║áI Hß╗Æ S╞á"} <span>Γå╗</span></button></div>
            </section>
          ) : (
            <>
          <div className="battle-arena">
            <div className="battle-unit player-unit">
              <span className="battle-unit-seal">{battle.hero.name?.slice(0, 1) ?? "σ░ç"}</span>
              <span className="section-kicker">DANH T╞»ß╗ÜNG</span><h4>{battle.hero.name ?? "T╞░ß╗¢ng ti├¬n phong"}</h4>
              <p>{battle.hero.title ?? "T╞░ß╗¢ng l─⌐nh"}{battle.hero.level ? ` ┬╖ Cß║Ñp ${battle.hero.level}` : ""}</p>
              <div className="battle-hp"><span style={{ width: `${Math.max(0, battle.hero.hp / battle.hero.maxHp * 100)}%` }} /></div>
              <small>SINH Lß╗░C ┬╖ {battle.hero.hp.toLocaleString("vi-VN")} / {battle.hero.maxHp.toLocaleString("vi-VN")}</small>
            </div>
            <div className="battle-versus">VS</div>
            <div className="battle-unit enemy-unit">
              <span className="battle-unit-seal">Φ│è</span>
              <span className="section-kicker">─Éß╗èCH QU├éN</span><h4>{battle.enemy.name}</h4>
              <p>S╞ín tß║╖c ┬╖ Tiß╗ün qu├ón</p>
              <div className="battle-hp enemy-hp"><span style={{ width: `${Math.max(0, battle.enemy.hp / battle.enemy.maxHp * 100)}%` }} /></div>
              <small>SINH Lß╗░C ┬╖ {battle.enemy.hp.toLocaleString("vi-VN")} / {battle.enemy.maxHp.toLocaleString("vi-VN")}</small>
            </div>
          </div>
          <div className="battle-status-line"><span>L╞»ß╗óT {battle.turn}</span><span>{battle.status === "ACTIVE" ? "GIAO CHIß║╛N" : battle.status === "VICTORY" ? "CHIß║╛N THß║«NG" : "THß║ñT Bß║áI"}</span></div>
          <div className="battle-resource">
            <div className="battle-resource-heading"><span>KH├ì Lß╗░C</span><strong>{battle.mana.current} / {battle.mana.max}</strong></div>
            <div className="battle-mana"><span style={{ width: `${Math.max(0, battle.mana.current / battle.mana.max * 100)}%` }} /></div>
            <small>{battle.skill ? `${battle.skill.name} ┬╖ Ti├¬u hao ${battle.skill.cost} ┬╖ S├ít th╞░╞íng ${battle.skill.powerPercent}%` : "Ch╞░a c├│ kß╗╣ n─âng chß╗º ─æß╗Öng khß║ú dß╗Ñng"}</small>
          </div>
          <div className="battle-log"><span className="section-kicker">DIß╗äN BIß║╛N CHIß║╛N TR╞»ß╗£NG</span><p>{battle.lastLog}</p></div>
          {battle.status === "ACTIVE" ? <div className="battle-actions"><button className="primary-button battle-action" disabled={battleBusy} onClick={() => attackBattle("NORMAL")}>{battleBusy ? "─ÉANG T├ìNH TO├üN..." : "─É├üNH TH╞»ß╗£NG ┬╖ +25 KH├ì Lß╗░C"} <span>ΓÜö</span></button><button className="primary-button battle-skill-action" disabled={battleBusy || !battle.skill || battle.mana.current < battle.skill.cost} onClick={() => attackBattle("SKILL")}>{battle.skill ? `THI TRIß╗éN ${battle.skill.name.toUpperCase()}` : "CH╞»A C├ô Kß╗╕ N─éNG"} <span>Γ£ª</span></button></div> : <div className="battle-result">
            <h4>{battle.status === "VICTORY" ? "─Éß║íi thß║»ng!" : "T╞░ß╗¢ng qu├ón tß║ím lui binh"}</h4>
            <p>{battle.status === "VICTORY" ? `Nhß║¡n ${battle.rewardExp} EXP cho nh├ón vß║¡t.` : "H├úy chuß║⌐n bß╗ï ─æß╗Öi h├¼nh v├á thß╗¡ lß║íi khi sß║╡n s├áng."}</p>
            <button className="primary-button" onClick={battle.territoryCode ? openWorldMap : openCampaign} disabled={battleBusy}>{battle.territoryCode ? "TRß╗₧ Lß║áI Bß║óN ─Éß╗Æ" : "TRß╗₧ Lß║áI CHIß║╛N Dß╗èCH"} <span>Γå╗</span></button>
          </div>}

            </>
          )}
          {error && <p className="inline-error">{error}</p>}
        </div>}
      </section>
      <footer className="site-footer"><span>HOA LINH ┬╖ Σ╕ëσ£ïσé│σÑç</span><span>THI├èN Hß║á CH╞»A ─Éß╗èNH ┬╖ ANH H├ÖNG Hß╗ÿI Tß╗ñ</span></footer>
    </main>
  );
}
