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
    lastLog: auto.log.at(-1)?.message ?? "Trận chiến đã kết thúc.",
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
  if (!response.ok) throw new Error(payload.message || "Không thể kết nối máy chủ. Vui lòng thử lại.");
  return payload as T;
}

const nations: Nation[] = [
  { code: "WEI", name: "Ngụy", title: "Hùng cứ phương Bắc", motto: "Kỷ cương · Mưu lược · Thiết huyết", description: "Lấy phép tắc và tài trị quốc làm trọng. Quy tụ những mưu sĩ và danh tướng kiệt xuất.", emblem: "魏", tone: "wei" },
  { code: "SHU", name: "Thục", title: "Chính thống Tây Xuyên", motto: "Nhân nghĩa · Trung dũng · Đồng tâm", description: "Trọng nghĩa khí và lòng trung thành. Xây dựng cơ nghiệp bằng niềm tin và tình huynh đệ.", emblem: "蜀", tone: "shu" },
  { code: "WU", name: "Ngô", title: "Bá chủ vùng Giang Đông", motto: "Thủy chiến · Kiên định · Tự cường", description: "Dựa vào địa thế sông nước và ý chí tự cường để giữ vững giang sơn.", emblem: "吳", tone: "wu" },
  { code: "QUN", name: "Quần", title: "Hào kiệt thiên hạ", motto: "Tự do · Dị sĩ · Hùng tâm", description: "Quy tụ những anh hùng không thuộc ba thế lực Ngụy, Thục, Ngô.", emblem: "群", tone: "qun" },
];

const steps = [
  { id: "account", label: "Tài khoản" },
  { id: "server", label: "Máy chủ" },
  { id: "nation", label: "Quốc gia" },
  { id: "character", label: "Nhân vật" },
];

export default function App() {
  const [apiStatus, setApiStatus] = useState("Đang kiểm tra máy chủ...");
  const [step, setStep] = useState<Step>("account");
  const [accountMode, setAccountMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [server, setServer] = useState("hoa-linh-01");
  const [servers, setServers] = useState<GameServer[]>([]);
  const [serverName, setServerName] = useState("Hoa Linh · Khởi Nguyên");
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
      .then((data) => setApiStatus(data.status === "ok" ? "Hệ thống API trực tuyến · Database kết nối" : "API chưa sẵn sàng"))
      .catch(() => setApiStatus("API chưa kết nối"));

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
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email)) return setError("Vui lòng nhập địa chỉ email hợp lệ.");
    if (password.length < 8) return setError("Mật khẩu phải có tối thiểu 8 ký tự.");
    setBusy(true);
    try {
      const data = await apiRequest<{ account: { id: string; email: string } }>(`/api/auth/${accountMode}`, {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setAccountEmail(data.account.email);
      const serverData = await apiRequest<{ servers: GameServer[] }>("/api/servers");
      setServers(serverData.servers);
      if (!serverData.servers.length) throw new Error("Hiện chưa có máy chủ khả dụng.");
      setServer(serverData.servers[0].code);
      setServerName(serverData.servers[0].name);
      setStep("server");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Không thể xác thực tài khoản.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể kiểm tra nhân vật.");
    } finally {
      setBusy(false);
    }
  }

  async function continueCharacter() {
    setError("");
    if (!/^[\p{L}\p{N}_ ]{3,16}$/u.test(characterName.trim())) return setError("Tên nhân vật dài 3–16 ký tự, chỉ gồm chữ, số, khoảng trắng hoặc dấu gạch dưới.");
    if (!nation) return setError("Vui lòng chọn quốc gia.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể tạo nhân vật.");
    } finally {
      setBusy(false);
    }
  }

  async function renameCharacter() {
    setError("");
    if (!/^[\p{L}\p{N}_ ]{3,16}$/u.test(renameName.trim())) {
      setError("Tên mới dài 3–16 ký tự, chỉ gồm chữ, số, khoảng trắng hoặc dấu gạch dưới.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể đổi tên nhân vật.");
    } finally {
      setBusy(false);
    }
  }

  function confirmNation() {
    if (!nation) return setError("Hãy chọn một quốc gia trước khi tiếp tục.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể tải danh tướng.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể bắt đầu công thành.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể tải bản đồ thiên hạ.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể tải nhiệm vụ.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể nhận thưởng nhiệm vụ.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể tải trang bị.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể thay đổi trang bị.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể cường hóa trang bị.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể tải đội hình.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể cập nhật đội hình.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể đổi kiểu bố trận.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể tải chiến dịch.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể bắt đầu trận chiến.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể tải hộp thư thông báo.");
    } finally {
      setBattleBusy(false);
    }
  }

  async function markNotificationRead(notificationId: string) {
    try {
      await apiRequest("/api/notifications/" + encodeURIComponent(notificationId) + "/read", { method: "POST", body: JSON.stringify({ serverCode: server }) });
      await refreshNotifications();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Không thể cập nhật thông báo.");
    }
  }

  async function markAllNotificationsRead() {
    try {
      await apiRequest("/api/notifications/read-all", { method: "POST", body: JSON.stringify({ serverCode: server }) });
      await refreshNotifications();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Không thể đánh dấu đã đọc.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể mở lại trận chiến.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể tải lịch sử chiến đấu.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể tải danh sách đối thủ.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể bắt đầu đối chiến.");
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
      setError(requestError instanceof Error ? requestError.message : "Không thể thực hiện lượt đánh.");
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
        <span className="game-loading-seal">華</span>
        <strong>ĐANG ĐIỀU HÀNH THIÊN HẠ</strong>
        <small>Đang đồng bộ dữ liệu với máy chủ · Vui lòng chờ</small>
        <i />
      </div>}
      <header className="site-header">
        <a className="wordmark" href="#" onClick={(event) => { event.preventDefault(); resetDemo(); }}>
          <span className="wordmark-seal">華</span><span><strong>HOA LINH</strong><small>TAM QUỐC TRUYỀN KỲ</small></span>
        </a>
        <div className="header-right"><span className="realm-label">THIÊN HẠ · VẠN THẾ</span><span className="api-indicator"><i />{apiStatus}</span></div>
      </header>

      {step === "complete" && <>
        <section className="game-hud">
          <div className="game-hud-player" title={`${profile?.displayName ?? characterName ?? "Minh Chủ"} · ${nations.find((item) => item.code === profile?.nation)?.name ?? selectedNation?.name ?? "Chưa rõ quốc gia"} · ${profile?.serverName ?? serverName}`}>
            <span className="hud-avatar">{profile?.displayName?.slice(0,1) ?? "將"}</span>
            <div><strong>{profile?.displayName ?? characterName ?? "Minh Chủ"}</strong><span>{nations.find((item) => item.code === profile?.nation)?.name ?? selectedNation?.name ?? "Chưa rõ quốc gia"}</span></div>
          </div>
          <div className="game-hud-stat" title="Cấp độ"><small>等級</small><strong>{profile?.level ?? 1}</strong></div>
          <div className="game-hud-stat" title="Kinh nghiệm"><small>經驗</small><strong>{(profile?.experience ?? 0).toLocaleString("vi-VN")} <i>EXP</i></strong></div>
          <div className="game-hud-status" title="Thế giới đang vận hành"><i/></div>
        </section>
        <nav className="game-world-dock" aria-label="Lối tắt thế giới">
          <button data-label="Thành" aria-label="Thành" title="Thành" className={completeView === "profile" ? "active" : ""} onClick={() => setCompleteView("profile")}><span>⌂</span></button>
          <button data-label="Thiên hạ" aria-label="Thiên hạ" title="Thiên hạ" className={completeView === "world" ? "active" : ""} onClick={openWorldMap}><span>地</span></button>
          <button data-label="Danh tướng" aria-label="Danh tướng" title="Danh tướng" className={completeView === "heroes" ? "active" : ""} onClick={openHeroGallery}><span>將</span></button>
          <button data-label="Bố trận" aria-label="Bố trận" title="Bố trận" className={completeView === "formation" ? "active" : ""} onClick={openFormation}><span>陣</span></button>
          <button data-label="Xuất chinh" aria-label="Xuất chinh" title="Xuất chinh" className={completeView === "campaign" ? "active" : ""} onClick={openCampaign}><span>⚔</span></button>
          <button data-label="Nhiệm vụ" aria-label="Nhiệm vụ" title="Nhiệm vụ" className={completeView === "quests" ? "active" : ""} onClick={openQuests}><span>令</span></button>
          <button data-label="Thông báo" aria-label="Thông báo" title="Thông báo" className={completeView === "notifications" ? "active" : ""} onClick={openNotifications}><span>鈴</span>{unreadNotificationCount > 0 && <i className="notification-dock-count">{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</i>}</button>
          <button data-label="Quân nhu" aria-label="Quân nhu" title="Quân nhu" className={completeView === "inventory" ? "active" : ""} onClick={() => setCompleteView("inventory")}><span>庫</span></button>
          <button data-label="Thoát" aria-label="Thoát" title="Thoát" onClick={resetDemo}><span>↪</span></button>
        </nav>
      </>}

      {step !== "complete" && <section className="intro">
        <p className="kicker">THIÊN HẠ PHÂN TRANH · ANH HÙNG XUẤT THẾ</p>
        <h1>Viết nên <em>đại nghiệp</em><br />giữa thời loạn thế</h1>
        <p className="intro-copy">Một lựa chọn hôm nay, một cơ nghiệp lưu danh hậu thế.</p>
      </section>}

      <section className={`onboarding-panel ${step === "complete" ? "player-world-panel" : ""}`}>
        {step !== "complete" && <div className="panel-heading">
          <div><span className="section-kicker">KHỞI TẠO HÀNH TRÌNH</span><h2>Bước vào thiên hạ</h2></div>
          <span className="step-count">{`0${stepIndex + 1} / 04`}</span>
        </div>}

        {step !== "complete" && <div className="stepper">
          {steps.map((item, index) => <div className={`step-node ${index <= stepIndex ? "active" : ""} ${index === stepIndex ? "current" : ""}`} key={item.id}>
            <span>{index < stepIndex ? "✓" : `0${index + 1}`}</span><small>{item.label}</small>
          </div>)}
        </div>}

        {step === "account" && <div className="step-content account-layout">
          <div className="step-aside"><span className="aside-mark">卷一</span><h3>Danh tính<br />của một<br /><em>minh chủ</em></h3><p>Khởi đầu bằng một tài khoản. Hành trình và thành tựu của bạn sẽ được lưu giữ tại từng máy chủ.</p></div>
          <div className="form-area">
            <div className="tab-switch"><button className={accountMode === "register" ? "selected" : ""} onClick={() => setAccountMode("register")}>Tạo tài khoản</button><button className={accountMode === "login" ? "selected" : ""} onClick={() => setAccountMode("login")}>Đăng nhập</button></div>
            <label>Email tài khoản<input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="minhchu@example.com" type="email" autoComplete="email" /></label>
            <label>Mật khẩu<input value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Tối thiểu 8 ký tự" type="password" autoComplete={accountMode === "register" ? "new-password" : "current-password"} /></label>
            <p className="field-hint">Tài khoản được xác thực và lưu trên máy chủ. Mật khẩu được băm trước khi lưu trữ.</p>
            {error && <p className="inline-error">{error}</p>}
            <button className="primary-button" disabled={busy} onClick={continueAccount}>{busy ? "ĐANG XỬ LÝ..." : accountMode === "register" ? "TẠO TÀI KHOẢN & TIẾP TỤC" : "ĐĂNG NHẬP & TIẾP TỤC"} <span>↗</span></button>
          </div>
        </div>}

        {step === "server" && <div className="step-content">
          <p className="content-lead">Mỗi máy chủ là một thế giới riêng. Mỗi tài khoản chỉ có một nhân vật trên một server, nhưng có thể tạo nhân vật độc lập ở các server khác.</p>
          {accountEmail && <p className="field-hint">Đang đăng nhập: {accountEmail}</p>}
          {servers.map((item, index) => <div className={`server-card ${server === item.code ? "selected-server" : ""}`} role="button" tabIndex={item.status === "OPEN" ? 0 : -1} key={item.id} onClick={() => { if (item.status === "OPEN") { setServer(item.code); setServerName(item.name); } }} onKeyDown={(event) => { if (event.key === "Enter" && item.status === "OPEN") { setServer(item.code); setServerName(item.name); } }}>
            <div className="server-icon">{String(index + 1).padStart(2, "0")}</div><div className="server-info"><span className="server-tag">{item.status === "OPEN" ? "MÁY CHỦ KHAI MỞ" : "MÁY CHỦ BẢO TRÌ"}</span><h3>{item.name}</h3><p>Thế giới độc lập · Nhân vật riêng theo máy chủ</p></div><div className="server-state"><i />{item.status === "OPEN" ? "Đang mở" : "Bảo trì"}</div><span className="radio-mark">{server === item.code ? "✓" : ""}</span>
          </div>)}
          {error && <p className="inline-error">{error}</p>}
          <div className="server-note"><span>ⓘ</span><p>Danh sách máy chủ được tải trực tiếp từ hệ thống. Mỗi tài khoản chỉ có một nhân vật trên mỗi máy chủ.</p></div>
          <div className="action-row"><button className="text-button" onClick={resetDemo}>Đăng xuất</button><button className="primary-button compact" disabled={busy || !servers.some((item) => item.code === server && item.status === "OPEN")} onClick={continueServer}>{busy ? "ĐANG KIỂM TRA..." : "CHỌN MÁY CHỦ"} <span>↗</span></button></div>
        </div>}

        {step === "nation" && <div className="step-content">
          <div className="nation-intro"><span className="section-kicker">THẾ CHÂN VẠC · BA CÕI TRANH HÙNG</span><h3>Chọn một quốc gia để phụng sự</h3><p>Quốc gia quyết định phe phái của nhân vật trong cuộc chiến thiên hạ.</p></div>
          <div className="nation-grid">
            {nations.map((item) => <button key={item.code} className={`nation-card ${item.tone} ${nation === item.code ? "chosen" : ""}`} onClick={() => { setNation(item.code); setError(""); }}>
              <span className="nation-emblem">{item.emblem}</span><span className="nation-subtitle">{item.title}</span><strong>{item.name}</strong><span className="nation-motto">{item.motto}</span><span className="nation-description">{item.description}</span><span className="nation-select">{nation === item.code ? "ĐÃ CHỌN ✓" : "CHỌN QUỐC GIA"}</span>
            </button>)}
          </div>
          <div className="nation-warning"><span>⚑</span><p><strong>Quốc gia được khóa sau khi tạo nhân vật.</strong> Không thể đổi quốc gia về sau. Hệ thống sẽ theo dõi dân số từng phe và có thể áp dụng cơ chế hỗ trợ phe yếu, nhưng không đặt quota cứng ở giai đoạn đầu.</p></div>
          {error && <p className="inline-error">{error}</p>}
          <div className="action-row"><button className="text-button" onClick={() => setStep("server")}>← Quay lại</button><button className="primary-button compact" disabled={!nation} onClick={confirmNation}>XÁC NHẬN QUỐC GIA <span>↗</span></button></div>
        </div>}

        

        

        {step === "character" && <div className="step-content character-layout">
          <div className="portrait-preview"><div className="portrait-ring"><span>將</span></div><small>CHÂN DUNG MINH CHỦ</small><p>Hình đại diện có thể thay đổi trong trò chơi.</p></div>
          <div className="form-area character-form">
            <span className="section-kicker">MÁY CHỦ · {serverName} · QUỐC GIA ĐÃ CHỌN: {selectedNation?.name ?? "—"}</span><h3>Đặt danh xưng</h3><p className="content-lead">Tên này sẽ xuất hiện trong bảng xếp hạng, chiến trường và các hoạt động quốc gia. Mỗi tài khoản chỉ có một nhân vật trên server này.</p>
            <label>Tên nhân vật<input value={characterName} onChange={(event) => setCharacterName(event.target.value)} maxLength={16} placeholder="Nhập danh xưng của bạn" /></label>
            <div className="name-counter">{characterName.length}/16 ký tự · Tối thiểu 3 ký tự</div>
            {error && <p className="inline-error">{error}</p>}
            <div className="action-row"><button className="text-button" onClick={() => setStep("nation")}>← Quay lại</button><button className="primary-button compact" disabled={busy} onClick={continueCharacter}>{busy ? "ĐANG TẠO..." : "TẠO NHÂN VẬT"} <span>↗</span></button></div>
          </div>
        </div>}



        {step === "complete" && completeView === "profile" && <div className="step-content complete-state player-capital-screen">
          <div className="capital-scene-wrap">
            <GameScene onNavigate={(destination) => { if (destination === "heroes") void openHeroGallery(); else if (destination === "formation") void openFormation(); else if (destination === "campaign") void openCampaign(); else if (destination === "world") void openWorldMap(); else if (destination === "equipment") void openEquipment(); else if (destination === "quests") void openQuests(); else if (destination === "pvp") void openPvp(); else if (destination === "history") void openBattleHistory(); else setCompleteView("inventory"); }}/>
            <div className="capital-scene-overlay"><span className="section-kicker">HOA LINH · {profile?.serverName ?? serverName}</span><strong>{profile?.displayName ?? characterName ?? "MINH CHỦ"} · {nations.find((item) => item.code === profile?.nation)?.name ?? selectedNation?.name ?? "THIÊN HẠ"}</strong><small>Chọn công trình để điều hành cơ nghiệp · Chọn cổng thành để xuất chinh</small></div>
            <div className="capital-player-status"><span>CẤP {profile?.level ?? 1}</span><strong>{(profile?.experience ?? 0).toLocaleString("vi-VN")} EXP</strong><i>● THẾ GIỚI TRỰC TUYẾN</i></div>
          </div>
        </div>}

        {step === "complete" && completeView === "inventory" && <div className="step-content inventory-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">QUÂN NHU · KHO TÀNG</span><h3>Túi Quân Nhu</h3><p>Vật phẩm và tài nguyên hiện có của nhân vật. Số lượng được lấy trực tiếp từ hồ sơ máy chủ.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>← Thành trì</button>
          </div>
          <div className="inventory-overview">
            <div><span>CẤP ĐỘ</span><strong>{profile?.level ?? 1}</strong></div>
            <div><span>KINH NGHIỆM</span><strong>{(profile?.experience ?? 0).toLocaleString("vi-VN")}</strong></div>
            <div><span>VẬT PHẨM</span><strong>{profile?.inventory.reduce((sum,item)=>sum+item.quantity,0) ?? 0}</strong></div>
          </div>
          {profile?.inventory.length ? <div className="inventory-grid">{profile.inventory.map((item) => <article className="inventory-item" key={item.code}>
            <span className="inventory-item-icon">{item.code === "RENAME_SCROLL" ? "令" : item.code.slice(0,1)}</span>
            <div><small>{item.code}</small><strong>{item.name}</strong></div>
            <b>×{item.quantity}</b>
          </article>)}</div> : <div className="hero-empty-state"><span className="hero-empty-seal">庫</span><h4>Kho quân nhu đang trống</h4><p>Vật phẩm nhận được từ hoạt động sẽ xuất hiện tại đây.</p></div>}
          <div className="inventory-note">Dữ liệu kho được đồng bộ từ máy chủ. Giao dịch cửa hàng và vật phẩm chưa có API sẽ không hiển thị thao tác mua/bán giả lập.</div>
        </div>}

        {step === "complete" && completeView === "heroes" && <div className="step-content hero-gallery">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">TÀNG KINH CÁC · ANH HÙNG HỘI TỤ</span><h3>Danh Tướng</h3><p>Tra cứu danh mục tướng và bộ sưu tập của nhân vật tại {profile?.serverName ?? serverName}.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>← Hồ sơ nhân vật</button>
          </div>
          <div className="hero-filter-bar">
            <input value={heroSearch} onChange={(event) => setHeroSearch(event.target.value)} placeholder="Tìm tên hoặc danh hiệu tướng..." aria-label="Tìm tướng" />
            <select value={heroNationFilter} onChange={(event) => setHeroNationFilter(event.target.value as "ALL" | NationCode)} aria-label="Lọc quốc gia">
              <option value="ALL">Tất cả quốc gia</option><option value="WEI">Ngụy</option><option value="SHU">Thục</option><option value="WU">Ngô</option><option value="QUN">Quần</option>
            </select>
            <select value={heroRarityFilter} onChange={(event) => setHeroRarityFilter(event.target.value)} aria-label="Lọc phẩm chất">
              <option value="ALL">Tất cả phẩm chất</option>
              {[...new Set(heroCatalog.map((hero) => hero.rarity))].sort().map((rarity) => <option key={rarity} value={rarity}>{rarity}</option>)}
            </select>
          </div>
          <div className="hero-gallery-meta"><span>{heroCatalog.length} danh tướng trong danh mục</span><span>{ownedHeroes.length} tướng đang sở hữu</span></div>
          {heroCatalog.length === 0 ? <div className="hero-empty-state"><span className="hero-empty-seal">將</span><h4>Danh sách tướng đang được chuẩn bị</h4><p>Khung Danh Tướng đã kết nối với máy chủ. Nội dung tướng sẽ xuất hiện sau khi danh mục nhân vật, phẩm chất, chỉ số và kỹ năng được duyệt và đưa vào dữ liệu game.</p><small>BỘ SƯU TẬP HIỆN TẠI · {ownedHeroes.length} TƯỚNG</small></div> : <div className="hero-gallery-layout">
            <div className="hero-card-grid">
              {heroCatalog.filter((hero) => (heroNationFilter === "ALL" || hero.nation === heroNationFilter) && (heroRarityFilter === "ALL" || hero.rarity === heroRarityFilter) && `${hero.name} ${hero.title}`.toLocaleLowerCase().includes(heroSearch.trim().toLocaleLowerCase())).map((hero) => <button key={hero.id} className={`hero-card ${selectedHeroId === hero.id ? "selected" : ""}`} onClick={() => setSelectedHeroId(hero.id)}>
                <span className={`hero-card-seal ${hero.nation.toLowerCase()}`}>{hero.name.slice(0, 1)}</span><span className="hero-card-rarity">{hero.rarity}</span><strong>{hero.name}</strong><small>{hero.title || "Danh tướng"}</small><span className="hero-card-tags">{nations.find((item) => item.code === hero.nation)?.name ?? hero.nation} · {hero.role}</span><span className="hero-card-owned">{ownedHeroes.some((owned) => owned.heroId === hero.id) ? "ĐÃ SỞ HỮU" : "DANH MỤC"}</span>
              </button>)}
            </div>
            {selectedHeroId && (() => { const hero = heroCatalog.find((item) => item.id === selectedHeroId); if (!hero) return null; const owned = ownedHeroes.find((item) => item.heroId === hero.id); return <aside className="hero-detail-panel">
              <div className={`hero-detail-seal ${hero.nation.toLowerCase()}`}>{hero.name.slice(0, 1)}</div><span className="section-kicker">HỒ SƠ DANH TƯỚNG</span><h4>{hero.name}</h4><p className="hero-detail-title">{hero.title}</p><div className="hero-detail-tags">{nations.find((item) => item.code === hero.nation)?.name ?? hero.nation} · {hero.rarity} · {hero.role}</div>
              <div className="hero-stat-grid"><div><span>Sinh lực</span><strong>{hero.baseStats.hp.toLocaleString("vi-VN")}</strong></div><div><span>Công kích</span><strong>{hero.baseStats.attack.toLocaleString("vi-VN")}</strong></div><div><span>Phòng ngự</span><strong>{hero.baseStats.defense.toLocaleString("vi-VN")}</strong></div><div><span>Tốc độ</span><strong>{hero.baseStats.speed.toLocaleString("vi-VN")}</strong></div></div>
              <h5>Kỹ năng</h5>{hero.skills.length ? <div className="hero-skill-list">{hero.skills.map((skill) => <div key={skill.code}><strong>{skill.name}</strong><small>{skill.type} · Mở khóa cấp {skill.unlockLevel}</small><p>{skill.description}</p></div>)}</div> : <p className="hero-no-skills">Chưa có dữ liệu kỹ năng.</p>}
              <div className="hero-ownership">{owned ? `ĐANG SỞ HỮU · CẤP ${owned.level} · ${owned.stars} SAO` : "CHƯA SỞ HỮU"}</div>
            </aside>; })()}
          </div>}
          {heroCatalog.length > 0 && heroCatalog.filter((hero) => (heroNationFilter === "ALL" || hero.nation === heroNationFilter) && (heroRarityFilter === "ALL" || hero.rarity === heroRarityFilter) && `${hero.name} ${hero.title}`.toLocaleLowerCase().includes(heroSearch.trim().toLocaleLowerCase())).length === 0 && <p className="hero-no-results">Không tìm thấy danh tướng phù hợp với bộ lọc.</p>}
          {error && <p className="inline-error">{error}</p>}
        </div>}



        {step === "complete" && completeView === "world" && <div className="step-content world-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">THIÊN HẠ · CƯƠNG VỰC</span><h3>Bản Đồ Tam Quốc</h3><p>Lãnh thổ được lưu độc lập trên từng máy chủ. Chủ thành duy trì liên tục, không tự đặt lại theo ngày; trận công thành bỏ dở tự kết thúc sau 30 phút không thao tác.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>← Hồ sơ nhân vật</button>
          </div>
          <div className="world-control-summary">
            <div className="wei"><span>NGỤY</span><strong>{worldControlCounts.WEI}</strong><small>THÀNH TRÌ</small></div>
            <div className="shu"><span>THỤC</span><strong>{worldControlCounts.SHU}</strong><small>THÀNH TRÌ</small></div>
            <div className="wu"><span>NGÔ</span><strong>{worldControlCounts.WU}</strong><small>THÀNH TRÌ</small></div>
            <div className="qun"><span>QUẦN</span><strong>{worldControlCounts.QUN}</strong><small>THÀNH TRÌ</small></div>
            <div className="neutral"><span>TRUNG LẬP</span><strong>{worldControlCounts.NEUTRAL}</strong><small>THÀNH TRÌ</small></div>
          </div>
          <div className={`world-map-board world-map-board-phaser ${worldMapDragging ? "is-dragging" : ""}`} onPointerDown={beginWorldMapPan} onPointerMove={moveWorldMapPan} onPointerUp={endWorldMapPan} onPointerCancel={endWorldMapPan} onWheel={(event) => {
            event.preventDefault();
            setWorldMapZoom((zoom) => Math.max(1, Math.min(1.5, Number((zoom + (event.deltaY < 0 ? 0.05 : -0.05)).toFixed(2)))));
          }}>
            <div className="world-map-zoom-layer" style={{ transform: "translate(" + worldMapPan.x + "px, " + worldMapPan.y + "px) scale(" + worldMapZoom + ")" }}>
              <PhaserWorldMap territories={worldTerritories} selectedCode={selectedTerritoryCode} />
              <span className="world-map-label north">BẮC CẢNH</span><span className="world-map-label center">TRUNG NGUYÊN</span><span className="world-map-label south">GIANG NAM</span>
              {worldTerritories.map((territory) => <button key={territory.code} type="button" aria-pressed={selectedTerritoryCode===territory.code} title={territory.name + " · " + (territory.ownerNation ?? "Trung lập")} className={`territory-node ${territory.ownerNation?.toLowerCase() ?? "neutral"} ${selectedTerritoryCode===territory.code?"selected":""}`} style={{left:territory.mapX+"%",top:territory.mapY+"%"}} onClick={()=>setSelectedTerritoryCode(territory.code)}>
                <span>{territory.ownerNation==="WEI"?"魏":territory.ownerNation==="SHU"?"蜀":territory.ownerNation==="WU"?"吳":territory.ownerNation==="QUN"?"群":"城"}</span><strong>{territory.name}</strong>
              </button>)}
            </div>
            <div className="world-map-zoom-controls" role="group" aria-label="Điều khiển tỷ lệ bản đồ">
              <button type="button" aria-label="Phóng to bản đồ" title="Phóng to" disabled={worldMapZoom >= 1.5} onClick={() => setWorldMapZoom((zoom) => Math.min(1.5, Number((zoom + 0.1).toFixed(2))))}>+</button>
              <span aria-live="polite">{Math.round(worldMapZoom * 100)}%</span>
              <button type="button" aria-label="Thu nhỏ bản đồ" title="Thu nhỏ" disabled={worldMapZoom <= 1} onClick={() => setWorldMapZoom((zoom) => Math.max(1, Number((zoom - 0.1).toFixed(2))))}>−</button>
              <button type="button" aria-label="Đặt lại tỷ lệ bản đồ" title="Đặt lại" disabled={worldMapZoom === 1} onClick={() => { setWorldMapZoom(1); setWorldMapPan({ x: 0, y: 0 }); }}>↺</button>
            </div>
          </div>
          <div className="battle-team-selector"><label>ĐỘI XUẤT TRẬN<select value={selectedArmyNo} onChange={(event) => setSelectedArmyNo(Number(event.target.value))}>{armies.map((army) => <option key={army.teamNo} value={army.teamNo}>{army.teamName} · {army.slots.filter((slot) => slot.hero).length}/3 tướng</option>)}</select></label></div>
          {(() => { const selected=worldTerritories.find((item)=>item.code===selectedTerritoryCode); if(!selected)return null; const owner=nations.find((item)=>item.code===selected.ownerNation); return <div className="territory-detail">
            <div><span className="section-kicker">{selected.regionName}</span><h4>{selected.name}</h4><p>{selected.description}</p>
              <div className="territory-influence-list">
                {(["WEI","SHU","WU","QUN"] as const).map((nationCode)=> <div key={nationCode}><span>{nations.find((item)=>item.code===nationCode)?.name??nationCode}</span><div><i style={{width:`${Math.min(100,selected.influenceByNation[nationCode]/selected.captureThreshold*100)}%`}} /></div><strong>{selected.influenceByNation[nationCode]} / {selected.captureThreshold}</strong></div>)}
              </div>
            </div>
            <div className="territory-detail-owner"><span>CHỦ THÀNH</span><strong className={selected.ownerNation?.toLowerCase()??"neutral"}>{owner?.name??"Trung lập"}</strong><small>{selected.ownerNation===profile?.nation?"Lãnh thổ thuộc quốc gia của bạn":selected.ownerNation?"Lãnh thổ do quốc gia khác kiểm soát":"Chưa thuộc quyền kiểm soát của quốc gia nào"}</small>
              <small>Chiến thắng công thành: +{selected.influenceReward} ảnh hưởng · Hồi lượt: {selected.attackCooldownSeconds} giây</small>
              <button className="primary-button territory-attack-button" disabled={battleBusy || selected.ownerNation===profile?.nation || selected.playerCooldownSeconds>0} onClick={()=>startTerritoryBattle(selected.code)}>{selected.ownerNation===profile?.nation?"THÀNH TRÌ QUỐC GIA":selected.playerCooldownSeconds>0?`CHỜ ${selected.playerCooldownSeconds} GIÂY`:"CÔNG THÀNH · ⚔"}</button>
            </div>
          </div>; })()}
          {nationEvents && <section className="nation-events-panel">
            <div className="nation-ranking-heading"><div><span className="section-kicker">THỜI KHẮC XUẤT QUÂN</span><h4>Lịch Quốc Chiến</h4></div><span className="nation-event-nation">{nations.find((item)=>item.code===nationEvents.nation)?.name??nationEvents.nation}</span></div>
            <p className="nation-event-intro">Khung giờ được cấu hình riêng theo máy chủ và quốc gia. Thời gian hiển thị theo múi giờ của từng lịch.</p>
            {nationEvents.events.map((event)=><article className="nation-event-card" key={event.code}>
              <div className="nation-event-card-heading"><strong>{event.name}</strong><span className={event.activeNow?"is-open":"is-closed"}>{event.activeNow?"ĐANG MỞ":"CHƯA MỞ"}</span></div>
              <p>{event.description}</p>
              {event.configuredWindows.length ? event.configuredWindows.map((window,index)=><div className="nation-event-window" key={`${window.eventCode}-${window.startTime}-${index}`}>
                <strong>{window.startTime} – {window.endTime}</strong><span>{window.weekdays.length===7?"Hằng ngày":window.weekdays.join(" · ")}</span><small>{window.timezone} · Giờ hiện tại: {window.localTime}</small>
              </div>) : <div className="nation-event-unconfigured">Chưa thiết lập khung giờ cho quốc gia này trên máy chủ.</div>}
            </article>)}
            {!nationEvents.events.length && <p className="hero-no-results">Hiện chưa có hoạt động quốc gia được kích hoạt.</p>}
          </section>}
          {nationOffices && <section className="nation-offices-panel">
            <div className="nation-ranking-heading"><div><span className="section-kicker">TRIỀU ĐÌNH · QUỐC CHÍNH</span><h4>Chức Quan Quốc Gia</h4></div><span className="nation-event-nation">{nations.find((item)=>item.code===nationOffices.nation)?.name??nationOffices.nation}</span></div>
            <p className="nation-event-intro">Chức vị được quản lý riêng theo máy chủ và quốc gia. Người giữ chức, số ghế và nhiệm kỳ sẽ hiển thị theo dữ liệu bổ nhiệm chính thức.</p>
            {nationOffices.offices.length ? <div className="nation-office-list">{nationOffices.offices.map((office)=><article className="nation-office-card" key={office.code}>
              <div className="nation-office-heading"><strong>{office.name}</strong><span>{office.holders.length}/{office.maxSeats} ghế</span></div>
              {office.description && <p>{office.description}</p>}
              {office.holders.length ? office.holders.map((holder)=><div className="nation-office-holder" key={holder.characterId}><strong>#{holder.seatNo} · {holder.displayName}</strong><small>{holder.termEndsAt ? `Nhiệm kỳ đến ${new Date(holder.termEndsAt).toLocaleString("vi-VN")}` : "Chưa thiết lập ngày kết thúc nhiệm kỳ"}</small></div>) : <div className="nation-event-unconfigured">Chức vị hiện chưa có người đảm nhiệm.</div>}
            </article>)}</div> : <div className="nation-event-unconfigured">Danh mục chức quan chưa được thiết lập. Chưa có chức danh hoặc nhiệm kỳ nào được áp đặt mặc định.</div>}
          </section>}
          {nationRanking && <section className="nation-ranking-panel">
            <div className="nation-ranking-heading"><div><span className="section-kicker">BẢNG CÔNG TRẠNG</span><h4>Hào Kiệt Quốc Gia</h4></div><div className="nation-my-rank"><small>THỨ HẠNG CỦA BẠN</small><strong>{nationRanking.myRank ? `#${nationRanking.myRank}` : "—"}</strong></div></div>
            <div className="nation-ranking-summary"><span>{nations.find((item)=>item.code===nationRanking.nation)?.name??nationRanking.nation}</span><strong>{nationRanking.myContribution.contribution_points} điểm công trạng</strong><small>{nationRanking.myContribution.territory_victories} chiến thắng công thành</small></div>
            {nationRanking.ranking.length ? <div className="nation-ranking-list">{nationRanking.ranking.map((item)=><div key={item.characterId} className={item.characterId===profile?.id?"self":""}><strong>#{item.rank}</strong><span>{item.displayName}</span><small>{item.territoryVictories} thắng</small><b>{item.contributionPoints.toLocaleString("vi-VN")} điểm</b></div>)}</div> : <p className="hero-no-results">Chưa có chiến công công thành trong quốc gia.</p>}
          </section>}
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "quests" && <div className="step-content quest-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">CÔNG HUÂN · HÀNH TRÌNH</span><h3>Nhiệm Vụ Cá Nhân</h3><p>Hoàn thành các cột mốc chiến đấu và phát triển để nhận EXP cùng nguyên liệu rèn.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>← Hồ sơ nhân vật</button>
          </div>
          <div className="quest-list">
            {questEntries.map((quest) => <article className={`quest-card ${quest.claimed ? "claimed" : quest.completed ? "completed" : ""}`} key={quest.code}>
              <div className="quest-card-copy"><span>{quest.claimed ? "ĐÃ NHẬN THƯỞNG" : quest.completed ? "HOÀN THÀNH" : "ĐANG TIẾN HÀNH"}</span><strong>{quest.title}</strong><p>{quest.description}</p></div>
              <div className="quest-progress"><div><span>TIẾN ĐỘ</span><strong>{Math.min(quest.progress, quest.target)} / {quest.target}</strong></div><div className="quest-progress-track"><i style={{width:`${Math.min(100,quest.progress/quest.target*100)}%`}} /></div></div>
              <div className="quest-reward"><span>PHẦN THƯỞNG</span><strong>{quest.rewardExp} EXP · {quest.rewardStones} Đá Rèn</strong></div>
              <button className="primary-button quest-claim" disabled={battleBusy || !quest.completed || quest.claimed} onClick={() => claimQuest(quest.code)}>{quest.claimed ? "ĐÃ NHẬN" : quest.completed ? "NHẬN THƯỞNG" : "CHƯA HOÀN THÀNH"} <span>↗</span></button>
            </article>)}
          </div>
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "equipment" && <div className="step-content equipment-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">BẢO KHÍ · RÈN LUYỆN</span><h3>Trang Bị Danh Tướng</h3><p>Trang bị nhận từ lần đầu vượt các ải chiến dịch. Cường hóa tăng thêm chỉ số cơ bản của món đồ.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>← Hồ sơ nhân vật</button>
          </div>
          <div className="equipment-materials"><span>ĐÁ RÈN</span><strong>{smithingStones}</strong><small>Mỗi lần cường hóa tiêu hao 1 viên · Tối đa +10</small></div>
          <div className="equipment-list">
            {equipmentEntries.map((item) => <article className={`equipment-card ${item.instance_id ? "owned" : "unowned"}`} key={item.code}>
              <div className="equipment-card-heading"><span>{item.slot_code === "WEAPON" ? "VŨ KHÍ" : item.slot_code === "ARMOR" ? "GIÁP TRỤ" : "PHỤ KIỆN"}</span><strong>{item.name}</strong><small>{item.description}</small></div>
              <div className="equipment-stats"><span>HP +{item.hp_bonus}</span><span>Công +{item.attack_bonus}</span><span>Thủ +{item.defense_bonus}</span></div>
              {item.instance_id ? <>
                <div className="equipment-owned-status">{item.equipped_slot ? "ĐANG TRANG BỊ" : "ĐANG CẤT GIỮ"} · CƯỜNG HÓA +{item.enhancement_level ?? 0}</div>
                <div className="equipment-actions">
                  <button className="text-button" disabled={battleBusy} onClick={() => changeEquipment(item.instance_id!, !item.equipped_slot)}>{item.equipped_slot ? "THÁO TRANG BỊ" : "TRANG BỊ"}</button>
                  <button className="text-button" disabled={battleBusy || smithingStones < 1 || (item.enhancement_level ?? 0) >= 10} onClick={() => enhanceEquipment(item.instance_id!)}>CƯỜNG HÓA · 1 ĐÁ RÈN</button>
                </div>
              </> : <div className="equipment-owned-status unavailable">CHƯA SỞ HỮU · VƯỢT ẢI ĐỂ NHẬN</div>}
            </article>)}
          </div>
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "formation" && <div className="step-content formation-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">BINH PHÁP · BỐ TRẬN</span><h3>Đội Hình Xuất Chiến</h3><p>Mỗi đội có tối đa 3 danh tướng. Hai kiểu bố trận sử dụng vị trí 1–3–5 hoặc 2–4–6.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>← Hồ sơ nhân vật</button>
          </div>
          <div className="formation-team-tabs">
            {[1,2,3].map((teamNo) => {
              const unlocked = characterLevelForArmies >= (teamNo === 1 ? 1 : teamNo === 2 ? 14 : 36);
              const army = armies.find((item) => item.teamNo === teamNo);
              return <button key={teamNo} className={selectedArmyNo === teamNo ? "selected" : ""} disabled={!unlocked || battleBusy} onClick={() => setSelectedArmyNo(teamNo)}>
                Đội {teamNo}{!unlocked ? ` · Mở cấp ${teamNo === 2 ? 14 : 36}` : army ? "" : " · Chưa khởi tạo"}
              </button>;
            })}
          </div>
          <div className="formation-type-toggle">
            <span>Kiểu bố trận</span>
            <button className={armies.find((army) => army.teamNo === selectedArmyNo)?.formationType === "ODD" ? "selected" : ""} disabled={battleBusy} onClick={() => changeArmyFormation("ODD")}>1 · 3 · 5</button>
            <button className={armies.find((army) => army.teamNo === selectedArmyNo)?.formationType === "EVEN" ? "selected" : ""} disabled={battleBusy} onClick={() => changeArmyFormation("EVEN")}>2 · 4 · 6</button>
          </div>
          <div className="formation-board">
            {(armies.find((army) => army.teamNo === selectedArmyNo)?.slots ?? []).map((slot) => <div className={`formation-slot ${slot.hero ? "occupied" : ""} ${slot.active ? "" : "inactive"}`} key={slot.slot}>
              <span className="formation-slot-number">VỊ TRÍ {slot.slot}{slot.active ? "" : " · KHÔNG KÍCH HOẠT"}</span>
              {slot.hero ? <><strong>{slot.hero.name}</strong><small>{slot.hero.title} · Cấp {slot.hero.level} · {slot.hero.stars} sao</small></> : <strong className="formation-empty">{slot.active ? "Chưa bố trí" : "Không sử dụng"}</strong>}
              <select aria-label={`Chọn tướng vị trí ${slot.slot}`} value={slot.hero?.instanceId ?? ""} disabled={battleBusy || !slot.active} onChange={(event) => assignFormation(slot.slot, event.target.value)}>
                <option value="">-- Trống --</option>
                {formationRoster.map((hero) => <option key={hero.instanceId} value={hero.instanceId}>{hero.name} · Cấp {hero.level}</option>)}
              </select>
            </div>)}
          </div>
          <p className="field-hint">Đã bố trí {(armies.find((army) => army.teamNo === selectedArmyNo)?.slots ?? []).filter((slot) => slot.hero).length}/3 vị trí. Một tướng không thể nằm trong nhiều đội.</p>
          {formationRoster.length === 0 && <p className="hero-no-results">Bạn chưa sở hữu danh tướng nào để bố trí.</p>}
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "pvp" && <div className="step-content pvp-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">CHIẾN TRƯỜNG · LIÊN QUỐC</span><h3>Đối Chiến Người Chơi</h3><p>Chọn một đội hình đang được bố trí bởi nhân vật thuộc quốc gia khác trên cùng máy chủ.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>← Hồ sơ nhân vật</button>
          </div>
          <div className="battle-team-selector"><label>ĐỘI XUẤT TRẬN<select value={selectedArmyNo} onChange={(event) => setSelectedArmyNo(Number(event.target.value))}>{armies.map((army) => <option key={army.teamNo} value={army.teamNo}>{army.teamName} · {army.slots.filter((slot) => slot.hero).length}/3 tướng</option>)}</select></label></div>
          {pvpOpponents.length ? <div className="pvp-opponent-list">{pvpOpponents.map((opponent) => <article className="pvp-opponent-card" key={`${opponent.characterId}-${opponent.teamNo}`}>
            <div><span className="section-kicker">{nations.find((item) => item.code === opponent.nation)?.name ?? opponent.nation} · ĐỘI {opponent.teamNo}</span><h4>{opponent.displayName}</h4><p>{opponent.teamName} · {opponent.formationType === "ODD" ? "Trận hình lẻ" : "Trận hình chẵn"} · {opponent.heroCount}/3 tướng</p></div>
            <button className="primary-button" disabled={battleBusy} onClick={() => startPvpBattle(opponent)}>{battleBusy ? "ĐANG XỬ LÝ..." : "KHIÊU CHIẾN"} <span>⚔</span></button>
          </article>)}</div> : <div className="hero-empty-state"><span className="hero-empty-seal">戰</span><h4>Chưa có đội hình đối thủ khả dụng</h4><p>Đối thủ cần có nhân vật ở quốc gia khác và đã bố trí ít nhất một tướng vào đội hình.</p></div>}
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "campaign" && <div className="step-content campaign-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">CHƯƠNG I · NGOẠI Ô HOA LINH</span><h3>Chiến Dịch</h3><p>Hoàn thành từng ải để mở khóa chặng kế tiếp và nhận EXP.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>← Hồ sơ nhân vật</button>
          </div>
          <div className="battle-team-selector"><label>ĐỘI XUẤT TRẬN<select value={selectedArmyNo} onChange={(event) => setSelectedArmyNo(Number(event.target.value))}>{armies.map((army) => <option key={army.teamNo} value={army.teamNo}>{army.teamName} · {army.slots.filter((slot) => slot.hero).length}/3 tướng</option>)}</select></label></div>
          <div className="campaign-stage-list">
          {campaignStages.map((stage, index) => <button key={stage.code} className={`campaign-stage ${stage.unlocked ? "unlocked" : "locked"} ${stage.cleared ? "cleared" : ""} ${selectedStageCode === stage.code ? "selected" : ""}`} disabled={!stage.unlocked || battleBusy} onClick={() => setSelectedStageCode(stage.code)}>
              <span className="campaign-stage-number">{String(index + 1).padStart(2, "0")}</span>
              <span className="campaign-stage-copy"><small>{stage.chapterName}</small><strong>{stage.name}</strong><span>{stage.description}</span><em>Địch: {stage.enemyName} · Thưởng: {stage.rewardExp} EXP</em></span>
              <span className="campaign-stage-status">{stage.cleared ? "ĐÃ VƯỢT" : stage.unlocked ? "CÓ THỂ VÀO" : "ĐÃ KHÓA"}</span>
            </button>)}
          </div>
          {campaignStages.some((stage) => stage.unlocked) && <button className="primary-button battle-action" disabled={battleBusy || !campaignStages.find((stage) => stage.code === selectedStageCode)?.unlocked} onClick={startBattle}>{battleBusy ? "ĐANG CHUẨN BỊ..." : "KHIÊU CHIẾN ẢI ĐÃ CHỌN"} <span>⚔</span></button>}
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "notifications" && <div className="step-content notification-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">TIN TỨC · CHIẾN SỰ · PHẦN THƯỞNG</span><h3>Hộp Thư Thiên Hạ</h3><p>Thông báo kết quả chiến đấu và phần thưởng được lưu trên máy chủ.</p></div>
            <div className="notification-heading-actions">
              {unreadNotificationCount > 0 && <button className="text-button" onClick={markAllNotificationsRead}>ĐÁNH DẤU TẤT CẢ ĐÃ ĐỌC</button>}
              <button className="text-button" onClick={() => setCompleteView("profile")}>← Trở về thành trì</button>
            </div>
          </div>
          {notifications.length > 0 ? <div className="notification-list">
            {notifications.map((item) => <article className={`notification-card ${item.readAt ? "read" : "unread"}`} key={item.id}>
              <span className="notification-seal">{item.type === "CAMPAIGN_REWARD" ? "功" : item.type === "SIEGE_RESULT" ? "城" : item.type === "PVP_RESULT" ? "戰" : "令"}</span>
              <div className="notification-copy"><div><strong>{item.title}</strong>{!item.readAt && <i>CHƯA ĐỌC</i>}</div><p>{item.message}</p><small>{new Date(item.createdAt).toLocaleString("vi-VN")}</small></div>
              <button className="notification-open-button" onClick={() => openNotificationBattle(item)}>{item.payload?.battleId ? "XEM KẾT QUẢ" : item.readAt ? "ĐÃ ĐỌC" : "ĐÁNH DẤU ĐÃ ĐỌC"}</button>
            </article>)}
          </div> : <div className="hero-empty-state"><span className="hero-empty-seal">鈴</span><h4>Hộp thư đang trống</h4><p>Kết quả chiến dịch, công thành và đối chiến sẽ được gửi về đây.</p></div>}
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "history" && <div className="step-content battle-history-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">CHIẾN TRƯỜNG · HỒ SƠ GIAO TRANH</span><h3>Lịch Sử Chiến Đấu</h3><p>30 trận gần nhất mà nhân vật của bạn tham gia, bao gồm cả chiến dịch, công thành và đối chiến.</p></div>
            <button className="text-button" onClick={() => setCompleteView("profile")}>← Hồ sơ nhân vật</button>
          </div>
          {battleHistory.length ? <div className="battle-history-list">{battleHistory.map((entry) => <article className="battle-history-card" key={entry.battleId}>
            <div><span className="section-kicker">{entry.mode === "CAMPAIGN" ? "CHIẾN DỊCH" : entry.mode === "SIEGE" ? "CÔNG THÀNH" : "PVP"} · {new Date(entry.createdAt).toLocaleString("vi-VN")}</span><h4>{entry.result.name}</h4><p>{entry.status === "VICTORY" ? "Chiến thắng" : entry.status === "DEFEAT" ? "Thất bại" : "Hòa"} · {entry.result.cycles} chu kỳ · {entry.result.log.length} diễn biến</p></div>
            <button className="primary-button" onClick={() => openHistoryBattle(entry)}>XEM NHẬT KÝ <span>↗</span></button>
          </article>)}</div> : <div className="hero-empty-state"><span className="hero-empty-seal">錄</span><h4>Chưa có lịch sử giao tranh</h4><p>Kết quả những trận tự động đầu tiên sẽ được lưu tại đây để xem lại.</p></div>}
          {error && <p className="inline-error">{error}</p>}
        </div>}

        {step === "complete" && completeView === "battle" && battle && <div className="step-content battle-screen">
          <div className="hero-gallery-heading">
            <div><span className="section-kicker">{battle.auto?.mode === "PVP" ? "CHIẾN TRƯỜNG · LIÊN QUỐC" : battle.territoryCode ? "CHIẾN DỊCH · CÔNG THÀNH" : "ẢI ĐẦU · NGOẠI Ô HOA LINH"}</span><h3>{battle.auto?.mode === "PVP" ? "Đối Chiến Người Chơi" : battle.territoryCode ? "Công Thành Chiến" : "Chiến Trường PvE"}</h3><p>{battle.auto ? "Chiến đấu tự động · Nhật ký được máy chủ xác thực và lưu lại." : "Trận đánh theo lượt · Kết quả và tài nguyên do máy chủ xử lý."}</p></div>
            <button className="text-button" onClick={battle.auto?.mode === "PVP" ? openPvp : battle.territoryCode ? openWorldMap : openCampaign}>← {battle.auto?.mode === "PVP" ? "Danh sách đối thủ" : battle.territoryCode ? "Bản đồ thiên hạ" : "Danh sách chiến dịch"}</button>
          </div>
          {battle.auto ? (
            <section className="auto-battle-result">
              <div className="auto-battle-summary">
                <div><span className="section-kicker">KẾT QUẢ · {battle.auto.mode === "CAMPAIGN" ? "CHIẾN DỊCH" : battle.auto.mode === "SIEGE" ? "CÔNG THÀNH" : "PVP"}</span><h4>{battle.auto.status === "VICTORY" ? "Đại thắng" : battle.auto.status === "DEFEAT" ? "Thất trận" : "Bất phân thắng bại"}</h4><p>{battle.auto.name} · {battle.auto.cycles} chu kỳ hành động</p></div>
                <div className="auto-battle-power"><span>CHIẾN LỰC ĐỘI TA</span><strong>{battle.auto.attackerPower.toLocaleString("vi-VN")}</strong><small>ĐỐI PHƯƠNG · {battle.auto.defenderPower.toLocaleString("vi-VN")}</small></div>
              </div>
              <BattlefieldScene result={battle.auto} />
              <div className="auto-battle-result-footer"><p>{battle.auto.powerFormula}</p><button className="primary-button" onClick={battle.auto.mode === "SIEGE" ? openWorldMap : battle.auto.mode === "CAMPAIGN" ? openCampaign : () => setCompleteView("profile")}>{battle.auto.mode === "SIEGE" ? "TRỞ LẠI BẢN ĐỒ" : battle.auto.mode === "CAMPAIGN" ? "TRỞ LẠI CHIẾN DỊCH" : "TRỞ LẠI HỒ SƠ"} <span>↻</span></button></div>
            </section>
          ) : (
            <>
          <div className="battle-arena">
            <div className="battle-unit player-unit">
              <span className="battle-unit-seal">{battle.hero.name?.slice(0, 1) ?? "將"}</span>
              <span className="section-kicker">DANH TƯỚNG</span><h4>{battle.hero.name ?? "Tướng tiên phong"}</h4>
              <p>{battle.hero.title ?? "Tướng lĩnh"}{battle.hero.level ? ` · Cấp ${battle.hero.level}` : ""}</p>
              <div className="battle-hp"><span style={{ width: `${Math.max(0, battle.hero.hp / battle.hero.maxHp * 100)}%` }} /></div>
              <small>SINH LỰC · {battle.hero.hp.toLocaleString("vi-VN")} / {battle.hero.maxHp.toLocaleString("vi-VN")}</small>
            </div>
            <div className="battle-versus">VS</div>
            <div className="battle-unit enemy-unit">
              <span className="battle-unit-seal">賊</span>
              <span className="section-kicker">ĐỊCH QUÂN</span><h4>{battle.enemy.name}</h4>
              <p>Sơn tặc · Tiền quân</p>
              <div className="battle-hp enemy-hp"><span style={{ width: `${Math.max(0, battle.enemy.hp / battle.enemy.maxHp * 100)}%` }} /></div>
              <small>SINH LỰC · {battle.enemy.hp.toLocaleString("vi-VN")} / {battle.enemy.maxHp.toLocaleString("vi-VN")}</small>
            </div>
          </div>
          <div className="battle-status-line"><span>LƯỢT {battle.turn}</span><span>{battle.status === "ACTIVE" ? "GIAO CHIẾN" : battle.status === "VICTORY" ? "CHIẾN THẮNG" : "THẤT BẠI"}</span></div>
          <div className="battle-resource">
            <div className="battle-resource-heading"><span>KHÍ LỰC</span><strong>{battle.mana.current} / {battle.mana.max}</strong></div>
            <div className="battle-mana"><span style={{ width: `${Math.max(0, battle.mana.current / battle.mana.max * 100)}%` }} /></div>
            <small>{battle.skill ? `${battle.skill.name} · Tiêu hao ${battle.skill.cost} · Sát thương ${battle.skill.powerPercent}%` : "Chưa có kỹ năng chủ động khả dụng"}</small>
          </div>
          <div className="battle-log"><span className="section-kicker">DIỄN BIẾN CHIẾN TRƯỜNG</span><p>{battle.lastLog}</p></div>
          {battle.status === "ACTIVE" ? <div className="battle-actions"><button className="primary-button battle-action" disabled={battleBusy} onClick={() => attackBattle("NORMAL")}>{battleBusy ? "ĐANG TÍNH TOÁN..." : "ĐÁNH THƯỜNG · +25 KHÍ LỰC"} <span>⚔</span></button><button className="primary-button battle-skill-action" disabled={battleBusy || !battle.skill || battle.mana.current < battle.skill.cost} onClick={() => attackBattle("SKILL")}>{battle.skill ? `THI TRIỂN ${battle.skill.name.toUpperCase()}` : "CHƯA CÓ KỸ NĂNG"} <span>✦</span></button></div> : <div className="battle-result">
            <h4>{battle.status === "VICTORY" ? "Đại thắng!" : "Tướng quân tạm lui binh"}</h4>
            <p>{battle.status === "VICTORY" ? `Nhận ${battle.rewardExp} EXP cho nhân vật.` : "Hãy chuẩn bị đội hình và thử lại khi sẵn sàng."}</p>
            <button className="primary-button" onClick={battle.territoryCode ? openWorldMap : openCampaign} disabled={battleBusy}>{battle.territoryCode ? "TRỞ LẠI BẢN ĐỒ" : "TRỞ LẠI CHIẾN DỊCH"} <span>↻</span></button>
          </div>}

            </>
          )}
          {error && <p className="inline-error">{error}</p>}
        </div>}
      </section>
      <footer className="site-footer"><span>HOA LINH · 三國傳奇</span><span>THIÊN HẠ CHƯA ĐỊNH · ANH HÙNG HỘI TỤ</span></footer>
    </main>
  );
}
