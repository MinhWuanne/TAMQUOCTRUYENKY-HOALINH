import { useEffect, useMemo, useState } from "react";

type BattleUnitView = { instanceId:string; name:string; slot:number; maxHp:number; hp:number; rage:number; effects:{type:string;remainingActions:number}[]; revived:boolean } | null;
type BattleLogView = { sequence:number; cycle:number; side:"A"|"B"; slot:number; actor:string; action:string; target:string|null; damage:number; healing:number; rageAfter:number|null; message:string };
type BattleResultView = {
  firstSide:"A"|"B";
  sideA:(BattleUnitView)[];
  sideB:(BattleUnitView)[];
  log:BattleLogView[];
};
type Props = { result:BattleResultView };

export default function BattlefieldScene({result}:Props) {
  const [index,setIndex] = useState(0);
  const [playing,setPlaying] = useState(true);
  const events = result.log;
  const current = events[index] ?? null;
  const currentActor = current ? `${current.side}:${current.actor}` : "";
  const currentTarget = current?.target ?? "";
  const teams = useMemo(() => ([
    { side:"A" as const, title:"QUÂN TA", units:result.sideA },
    { side:"B" as const, title:"ĐỊCH QUÂN", units:result.sideB },
  ]),[result.sideA,result.sideB]);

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
    }, 1350);
    return () => window.clearInterval(timer);
  },[playing,events.length]);

  function togglePlayback() {
    if (index >= events.length - 1) {
      setIndex(0);
      setPlaying(true);
      return;
    }
    setPlaying((value) => !value);
  }

  return (
    <section className="battlefield-replay" aria-label="Chiến trường 2.5D và phát lại nhật ký chiến đấu">
      <div className="battlefield-sky">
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
              const actor = Boolean(unit && currentActor === `${team.side}:${unit.name}`);
              const target = Boolean(unit && current?.target === unit.name && current.side !== team.side);
              const down = !unit || unit.hp <= 0;
              return <div className={`battlefield-soldier ${down?"down":""} ${actor?"acting":""} ${target?"targeted":""}`} key={unit?.instanceId ?? `empty-${slotIndex}`} style={{"--soldier-index":slotIndex} as React.CSSProperties}>
                <span className="soldier-shadow"/>
                <span className="soldier-body"><i/><b/><em/></span>
                {unit && <span className="soldier-label">{unit.name}</span>}
                {unit && <span className="soldier-health"><i style={{width:`${Math.max(0,unit.hp/unit.maxHp*100)}%`}}/></span>}
              </div>;
            })}
          </div>)}
          <div className="battlefield-clash">
            <span>⚔</span><small>GIAO PHONG</small>
          </div>
        </div>
        <div className="battlefield-caption">
          <span>{current ? `VÒNG ${current.cycle} · ${current.side === "A" ? "QUÂN TA" : "ĐỊCH"}` : "CHIẾN TRƯỜNG"}</span>
          <strong>{current?.message ?? "Trận chiến đã kết thúc"}</strong>
          <small>{current ? `HÀNH ĐỘNG #${current.sequence} · ${current.action}` : "Đã phát hết nhật ký"}</small>
        </div>
      </div>
      <div className="battlefield-replay-toolbar">
        <div><span className="section-kicker">TÁI HIỆN TRẬN ĐÁNH</span><strong>{index+1} / {events.length || 0}</strong></div>
        <button type="button" onClick={togglePlayback}>{playing ? "Ⅱ TẠM DỪNG" : index >= events.length-1 ? "↻ PHÁT LẠI" : "▶ TIẾP TỤC"}</button>
        <input aria-label="Tiến trình phát lại trận đánh" type="range" min={0} max={Math.max(0,events.length-1)} value={index} onChange={(event)=>{setIndex(Number(event.target.value));setPlaying(false);}}/>
      </div>
      <div className="battlefield-unit-rosters">
        {teams.map((team) => <div className={`battlefield-roster roster-${team.side.toLowerCase()}`} key={team.side}>
          <div className="battlefield-roster-heading"><strong>{team.title}</strong><small>{team.units.filter((unit)=>unit && unit.hp>0).length}/6 còn chiến đấu</small></div>
          <div className="battlefield-roster-list">{team.units.map((unit,slotIndex)=>{
            const active = Boolean(unit && currentActor === `${team.side}:${unit.name}`);
            const aimed = Boolean(unit && currentTarget === unit.name);
            return <div className={`battlefield-roster-unit ${!unit?"vacant":unit.hp<=0?"fallen":""} ${active?"active":""} ${aimed?"aimed":""}`} key={unit?.instanceId ?? slotIndex}>
              <span>Ô {slotIndex+1}</span><strong>{unit?.name ?? "Trống"}</strong>
              {unit && <><small>HP {unit.hp.toLocaleString("vi-VN")} / {unit.maxHp.toLocaleString("vi-VN")}</small><i><b style={{width:`${Math.max(0,unit.hp/unit.maxHp*100)}%`}}/></i>{unit.effects.length>0 && <em>{unit.effects.map((effect)=>effect.type).join(" · ")}</em>}</>}
            </div>;
          })}</div>
        </div>)}
      </div>
      <div className="battlefield-current-event">
        <span>{current ? `#${current.sequence} · VÒNG ${current.cycle}` : "KẾT THÚC"}</span>
        <p>{current?.message ?? "Không có diễn biến chiến đấu."}</p>
        <small>{current?.damage ? `SÁT THƯƠNG ${current.damage.toLocaleString("vi-VN")}` : ""}{current?.healing ? ` · HỒI PHỤC ${current.healing.toLocaleString("vi-VN")}` : ""}</small>
      </div>
    </section>
  );
}
