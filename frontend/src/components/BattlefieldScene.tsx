import { useEffect, useMemo, useState } from "react";

type BattleUnitView = {
  instanceId:string; name:string; slot:number; maxHp:number; hp:number; rage:number;
  effects:{type:string;remainingActions:number}[]; revived:boolean;
} | null;
type BattleLogView = {
  sequence:number; cycle:number; side:"A"|"B"; slot:number; actor:string;
  action:"NORMAL"|"SKILL"|"SKIP"|"DEFEAT"|"REVIVE";
  target?:string | null; targetSlots?:number[]; damage?:number; healing?:number; rageAfter?:number | null; message:string;
  state:{sideA:({instanceId:string;hp:number;rage:number;effects:{type:string;remainingActions:number}[];revived:boolean}|null)[];sideB:({instanceId:string;hp:number;rage:number;effects:{type:string;remainingActions:number}[];revived:boolean}|null)[]};
};
type BattleResultView = {
  firstSide:"A"|"B"; sideA:BattleUnitView[]; sideB:BattleUnitView[]; log:BattleLogView[];
};
type Props = { result:BattleResultView & { initialState?:BattleLogView["state"] } };

const actionLabels:Record<BattleLogView["action"],string> = {
  NORMAL:"ĐÁNH THƯỜNG", SKILL:"KỸ NĂNG", SKIP:"BỊ KHỐNG CHẾ", DEFEAT:"BỊ ĐÁNH BẠI", REVIVE:"HỒI SINH",
};

export default function BattlefieldScene({result}:Props) {
  const [index,setIndex] = useState(0);
  const [playing,setPlaying] = useState(true);
  const [playbackMs,setPlaybackMs] = useState(1450);
  const events = result.log;
  const current = events[index] ?? null;
  const teams = useMemo(() => {
    const snapshot = current?.state ?? result.initialState;
    const applySnapshot = (units: BattleUnitView[], states?: BattleLogView["state"]["sideA"]) => units.map((unit) => {
      if (!unit) return null;
      const state = states?.find((entry) => entry?.instanceId === unit.instanceId);
      return state ? { ...unit, hp: state.hp, rage: state.rage, effects: state.effects, revived: state.revived } : unit;
    });
    return [
      { side:"A" as const, title:"QUÂN TA", units:applySnapshot(result.sideA, snapshot?.sideA) },
      { side:"B" as const, title:"ĐỊCH QUÂN", units:applySnapshot(result.sideB, snapshot?.sideB) },
    ];
  },[result.sideA,result.sideB,result.initialState,current]);

  useEffect(() => {
    setIndex(0);
    setPlaying(true);
  },[result]);

  useEffect(() => {
    if (!playing || events.length < 2) return;
    const timer = window.setInterval(() => {
      setIndex((value) => {
        if (value >= events.length - 1) {
          setPlaying(false);
          return value;
        }
        return value + 1;
      });
    }, playbackMs);
    return () => window.clearInterval(timer);
  },[playing,events.length,playbackMs]);

  function togglePlayback() {
    if (index >= events.length - 1) {
      setIndex(0);
      setPlaying(true);
      return;
    }
    setPlaying((value) => !value);
  }

  function unitState(teamSide:"A"|"B", unit:NonNullable<BattleUnitView>) {
    if (!current) return {actor:false,target:false,fallen:false};
    const opposingSide = current.side === "A" ? "B" : "A";
    const actor = current.action !== "DEFEAT" && current.side === teamSide && current.slot === unit.slot;
    const targetsAlly = current.action === "REVIVE" || (current.healing ?? 0) > 0;
    const targetSide = targetsAlly ? current.side : opposingSide;
    const target = current.action !== "DEFEAT" && targetSide === teamSide && (current.targetSlots?.length ? current.targetSlots.includes(unit.slot) : current.target?.split(", ").includes(unit.name));
    const fallen = current.action === "DEFEAT" && current.side === teamSide && current.slot === unit.slot;
    return {actor,target,fallen};
  }

  function handleReplayKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    const target = event.target as HTMLElement;
    if (["BUTTON", "INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setIndex((value) => Math.max(0, value - 1));
      setPlaying(false);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setIndex((value) => Math.min(events.length - 1, value + 1));
      setPlaying(false);
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      togglePlayback();
    }
  }

  const effectKind = !current ? "idle"
    : current.action === "DEFEAT" ? "defeat"
    : current.action === "REVIVE" ? "revive"
    : current.action === "SKIP" ? "control"
    : (current.healing ?? 0) > 0 ? "heal"
    : current.action === "SKILL" ? "skill"
    : (current.damage ?? 0) > 0 ? "strike" : "idle";

  return (
    <section className="battlefield-replay" aria-label="Chiến trường 2.5D và phát lại nhật ký chiến đấu" tabIndex={0} onKeyDown={handleReplayKeyDown} aria-keyshortcuts="ArrowLeft ArrowRight Space Enter">
      <div className={`battlefield-sky effect-${effectKind}`}>
        <div className="battlefield-mountain mountain-back" />
        <div className="battlefield-mountain mountain-front" />
        <div className="battlefield-sun" />
        <div className="battlefield-banner banner-left"><span>漢</span></div>
        <div className="battlefield-banner banner-right"><span>戰</span></div>
        <div className="battlefield-wall wall-left"><i/><i/><i/><i/><i/></div>
        <div className="battlefield-wall wall-right"><i/><i/><i/><i/><i/></div>
        <div className="battlefield-ground">
          <div className="battlefield-road"/>
          <div className="battlefield-dust dust-one"/>
          <div className="battlefield-dust dust-two"/>
          {teams.map((team) => <div className={`battlefield-army army-${team.side.toLowerCase()}`} key={team.side}>
            {team.units.map((unit,slotIndex) => {
              const state = unit ? unitState(team.side,unit) : {actor:false,target:false,fallen:false};
              const down = !unit || unit.hp <= 0;
              return <div className={`battlefield-soldier ${down?"down":""} ${state.actor?"acting":""} ${state.target?"targeted":""} ${state.fallen?"falling":""} ${unit?.revived?"has-revived":""}`} key={unit?.instanceId ?? `empty-${slotIndex}`} style={{"--soldier-index":slotIndex} as React.CSSProperties}>
                <span className="soldier-shadow"/>
                <span className="soldier-body"><i/><b/><em/></span>
                {unit && <span className="soldier-label">{unit.name}</span>}
                {unit && <><span className="soldier-health" title={`HP ${unit.hp}/${unit.maxHp}`}><i style={{width:`${Math.max(0,unit.hp/unit.maxHp*100)}%`}}/></span><span className="soldier-rage" title={`Nộ khí ${unit.rage}/200`}><i style={{width:`${Math.max(0,Math.min(100,unit.rage/200*100))}%`}}/></span></>}
                {state.actor && current && <span className="soldier-action-mark">{current.action==="SKIP"?"KHÓA":current.action==="REVIVE"?"THI PHÁP":current.action==="SKILL"?"KỸ NĂNG":"XUẤT KÍCH"}</span>}
                {state.target && current && <span className={`soldier-impact ${effectKind}`}>{(current.healing ?? 0)>0?"+":(current.damage ?? 0)>0?"−":""}{(current.healing ?? 0)>0?current.healing!.toLocaleString("vi-VN"):(current.damage ?? 0)>0?current.damage!.toLocaleString("vi-VN"):current.action==="SKILL"?"✦":""}</span>}
                {state.fallen && <span className="soldier-fallen-mark">✕</span>}
              </div>;
            })}
          </div>)}
          <div className="battlefield-clash"><span>⚔</span><small>GIAO PHONG</small></div>
          {current && <div className={`battlefield-action-vfx vfx-${effectKind}`} key={current.sequence}>
            <span>{effectKind==="strike"?"✦":effectKind==="skill"?"✧":effectKind==="heal"?"＋":effectKind==="revive"?"☯":effectKind==="control"?"封":effectKind==="defeat"?"×":""}</span>
          </div>}
        </div>
        <div className="battlefield-caption" aria-live="polite" aria-atomic="true">
          <span>{current ? `VÒNG ${current.cycle} · ${current.side === "A" ? "QUÂN TA" : "ĐỊCH QUÂN"}` : "CHIẾN TRƯỜNG"}</span>
          <strong>{current?.message ?? "Trận chiến đã kết thúc"}</strong>
          <small>{current ? `HÀNH ĐỘNG #${current.sequence} · ${actionLabels[current.action]}` : "Đã phát hết nhật ký"}</small>
        </div>
      </div>
      <div className="battlefield-replay-toolbar">
        <div><span className="section-kicker">TÁI HIỆN TRẬN ĐÁNH</span><strong>{events.length ? index+1 : 0} / {events.length}</strong></div>
        <div className="battlefield-replay-controls">
          <button type="button" aria-label="Lùi một hành động" onClick={()=>{setIndex((value)=>Math.max(0,value-1));setPlaying(false);}} disabled={!events.length || index===0}>‹</button>
          <button type="button" onClick={togglePlayback} disabled={!events.length}>{playing ? "Ⅱ TẠM DỪNG" : index >= events.length-1 ? "↻ PHÁT LẠI" : "▶ TIẾP TỤC"}</button>
          <button type="button" aria-label="Tiến một hành động" onClick={()=>{setIndex((value)=>Math.min(events.length-1,value+1));setPlaying(false);}} disabled={!events.length || index>=events.length-1}>›</button>
          <label> TỐC ĐỘ
            <select aria-label="Tốc độ phát lại" value={playbackMs} onChange={(event)=>setPlaybackMs(Number(event.target.value))}>
              <option value={2200}>0.5×</option><option value={1450}>1×</option><option value={850}>1.5×</option><option value={500}>2×</option>
            </select>
          </label>
        </div>
        <input aria-label="Tiến trình phát lại trận đánh" type="range" min={0} max={Math.max(0,events.length-1)} value={index} disabled={!events.length} onChange={(event)=>{setIndex(Number(event.target.value));setPlaying(false);}}/>
      </div>
      <div className="battlefield-unit-rosters">
        {teams.map((team) => <div className={`battlefield-roster roster-${team.side.toLowerCase()}`} key={team.side}>
          <div className="battlefield-roster-heading"><strong>{team.title}</strong><small>{team.units.filter((unit)=>unit && unit.hp>0).length}/6 còn chiến đấu</small></div>
          <div className="battlefield-roster-list">{team.units.map((unit,slotIndex)=>{
            const state = unit ? unitState(team.side,unit) : {actor:false,target:false,fallen:false};
            return <div className={`battlefield-roster-unit ${!unit?"vacant":unit.hp<=0?"fallen":""} ${state.actor?"active":""} ${state.target?"aimed":""} ${unit?.revived?"revived":""}`} key={unit?.instanceId ?? slotIndex}>
              <span>Ô {slotIndex+1}</span><strong>{unit?.name ?? "Trống"}</strong>
              {unit && <><small>HP {unit.hp.toLocaleString("vi-VN")} / {unit.maxHp.toLocaleString("vi-VN")}</small><i><b style={{width:`${Math.max(0,unit.hp/unit.maxHp*100)}%`}}/></i><small>NỘ KHÍ {unit.rage} / 200</small><i className="rage-meter"><b style={{width:`${Math.max(0,Math.min(100,unit.rage/200*100))}%`}}/></i>{unit.effects.length>0 && <em>{unit.effects.map((effect)=>`${effect.type} (${effect.remainingActions})`).join(" · ")}</em>}{unit.revived && <em>ĐÃ HỒI SINH</em>}</>}
            </div>;
          })}</div>
        </div>)}
      </div>
      <div className={`battlefield-current-event event-${effectKind}`}>
        <span>{current ? `#${current.sequence} · VÒNG ${current.cycle} · ${actionLabels[current.action]}` : "KẾT THÚC"}</span>
        <p>{current?.message ?? "Không có diễn biến chiến đấu."}</p>
        <small>{current?.damage ? `SÁT THƯƠNG ${current.damage.toLocaleString("vi-VN")}` : ""}{current?.healing ? ` · HỒI PHỤC ${current.healing.toLocaleString("vi-VN")}` : ""}{current?.rageAfter !== null && current?.rageAfter !== undefined ? ` · NỘ ${current.rageAfter}/200` : ""}</small>
      </div>
      <p className="battlefield-replay-note">HP, nộ khí, trạng thái khống chế và hồi sinh được tái hiện theo ảnh chụp trạng thái máy chủ sau từng hành động. Phím ←/→ lùi hoặc tiến một hành động; Space/Enter phát hoặc tạm dừng khi vùng chiến trường đang được chọn.</p>
    </section>
  );
}
