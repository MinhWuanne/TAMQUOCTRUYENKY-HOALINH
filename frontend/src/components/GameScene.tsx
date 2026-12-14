type SceneDestination = "heroes" | "formation" | "campaign" | "world" | "equipment" | "quests" | "inventory";
type GameSceneProps = { compact?: boolean; onNavigate?: (destination: SceneDestination) => void };

const buildings: { id: SceneDestination; title: string; subtitle: string; left: string; top: string; symbol: string }[] = [
  { id: "heroes", title: "Tàng Kinh Các", subtitle: "Danh tướng", left: "18%", top: "46%", symbol: "將" },
  { id: "equipment", title: "Binh Khí Doanh", subtitle: "Trang bị", left: "34%", top: "57%", symbol: "兵" },
  { id: "formation", title: "Giáo Trường", subtitle: "Bố trận", left: "66%", top: "54%", symbol: "陣" },
  { id: "quests", title: "Nội Chính Phủ", subtitle: "Nhiệm vụ", left: "81%", top: "44%", symbol: "令" },
  { id: "inventory", title: "Quân Nhu Khố", subtitle: "Túi đồ", left: "49%", top: "71%", symbol: "庫" },
  { id: "campaign", title: "Cổng Xuất Chinh", subtitle: "Chiến dịch", left: "50%", top: "89%", symbol: "⚔" },
];

export default function GameScene({ compact = false, onNavigate }: GameSceneProps) {
  return (
    <div className={`game-scene ${compact ? "game-scene-compact" : ""}`} role="group" aria-label="Thành trì Hoa Linh 2.5D nhìn ngang">
      <svg viewBox="0 0 1440 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="scene-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#59636a"/><stop offset=".55" stopColor="#a18b70"/><stop offset="1" stopColor="#d0a77c"/></linearGradient>
          <linearGradient id="scene-ground" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#82765d"/><stop offset="1" stopColor="#3e4038"/></linearGradient>
          <linearGradient id="scene-wall" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#b7a58a"/><stop offset="1" stopColor="#625c50"/></linearGradient>
          <linearGradient id="scene-roof" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#4e4c45"/><stop offset="1" stopColor="#242b2d"/></linearGradient>
          <linearGradient id="scene-banner" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#8e342d"/><stop offset="1" stopColor="#4c211f"/></linearGradient>
          <filter id="scene-shadow"><feGaussianBlur stdDeviation="12"/></filter>
          <pattern id="scene-stone" width="58" height="30" patternUnits="userSpaceOnUse"><path d="M0 0H58M0 15H58M29 0V15M12 15V30" stroke="#282d2b" strokeOpacity=".22" fill="none"/></pattern>
        </defs>
        <rect width="1440" height="500" fill="url(#scene-sky)"/>
        <circle cx="1130" cy="108" r="55" fill="#e7c99a" opacity=".42"/>
        <path d="M0 240L120 130 230 222 360 104 505 230 650 142 780 225 930 112 1080 230 1215 135 1440 245V390H0Z" fill="#555f5b" opacity=".55"/>
        <path d="M0 275L150 190 280 270 430 175 580 275 740 190 890 275 1040 185 1190 280 1330 200 1440 255V410H0Z" fill="#4a5551" opacity=".68"/>
        <path d="M0 310Q240 245 450 310T900 302T1440 290V500H0Z" fill="#62604f"/>
        <path d="M0 370Q300 315 590 370T1120 350T1440 365V500H0Z" fill="#4c5146"/>
        <ellipse cx="720" cy="436" rx="770" ry="64" fill="#171c1b" opacity=".35" filter="url(#scene-shadow)"/>
        <path d="M0 365L1440 345V500H0Z" fill="url(#scene-ground)"/>
        <path d="M0 395L1440 372V500H0Z" fill="#77705a" opacity=".42"/>
        {/* watchtowers */}
        <g opacity=".78"><path d="M165 285V175H250V285Z" fill="#6f695c"/><path d="M148 178L205 130 267 178Z" fill="url(#scene-roof)"/><path d="M140 176H274L260 188H153Z" fill="#282e2c"/><path d="M1180 286V166H1270V286Z" fill="#6e685b"/><path d="M1160 168L1225 116 1290 168Z" fill="url(#scene-roof)"/><path d="M1154 166H1298L1282 180H1168Z" fill="#282e2c"/></g>
        {/* fortress walls */}
        <path d="M0 280L1440 260V404L0 430Z" fill="url(#scene-wall)"/><path d="M0 280L1440 260V288L0 309Z" fill="#c2b298"/><path d="M0 280L1440 260V404L0 430Z" fill="url(#scene-stone)" opacity=".72"/><path d="M0 309L1440 288" stroke="#e0cfb1" strokeOpacity=".38" strokeWidth="5"/>
        <g fill="#343b39" opacity=".72">{Array.from({ length: 19 }, (_, i) => (<rect key={i} x={35 + i * 78} y={333 - i * .7} width="35" height="55" rx="2" />))}</g>
        {/* central gatehouse */}
        <g><path d="M555 315V180H890V315Z" fill="#77705f"/><path d="M575 315V198H870V315Z" fill="#9b8a70"/><path d="M635 315V250Q720 188 805 250V315Z" fill="#282d2b"/><path d="M650 315V254Q720 207 790 254V315Z" fill="#151c1d"/><path d="M525 190L720 75 920 190Z" fill="url(#scene-roof)"/><path d="M505 190L720 58 940 190L905 198 720 104 540 198Z" fill="#353b38"/><path d="M510 190H930L900 207H540Z" fill="#252b2a"/><path d="M690 82L720 44 750 82" stroke="#c3a878" strokeWidth="5" fill="none"/><path d="M580 190V170H860V190" fill="#4a4a41"/><path d="M588 180H852" stroke="#c3a878" strokeWidth="3"/><rect x="698" y="226" width="44" height="88" fill="#7b332b"/><path d="M698 245H742M698 268H742M698 291H742" stroke="#d0b17b" strokeWidth="3" opacity=".7"/></g>
        {/* banners */}
        <g><path d="M470 108V302M970 112V298" stroke="#403b32" strokeWidth="7"/><path d="M473 118L555 133 543 238 473 221Z" fill="url(#scene-banner)"/><path d="M973 122L1055 137 1040 240 973 225Z" fill="url(#scene-banner)"/><path d="M487 148L532 157M486 166L527 175M486 184L523 193" stroke="#d5bb8a" strokeWidth="3" opacity=".7"/><path d="M988 152L1033 161M987 170L1028 179M986 188L1024 197" stroke="#d5bb8a" strokeWidth="3" opacity=".7"/></g>
        {/* workshops and foreground */}
        <g><path d="M170 350V285H315V350Z" fill="#776d5c"/><path d="M150 288L240 230 335 288Z" fill="#343a37"/><path d="M1080 355V292H1225V355Z" fill="#776d5c"/><path d="M1060 295L1150 238 1245 295Z" fill="#343a37"/><path d="M540 500L660 325H780L925 500Z" fill="#a08c6d" opacity=".75"/><path d="M625 500L700 330M820 500L750 330" stroke="#d2bd96" strokeOpacity=".22" strokeWidth="5"/></g>
        <g stroke="#343d32" strokeWidth="3" fill="none" opacity=".8"><path d="M75 444l-8-30m8 30 8-22m-8 22-19-17M1290 430l-7-27m7 27 12-24m-12 24-17-14M1360 449l-4-31m4 31 12-21m-12 21-18-15"/></g>
        {/* guards */}
        <g fill="#242a29" opacity=".88"><g transform="translate(385 350)"><circle cx="0" cy="-20" r="9"/><path d="M-10-10L10-10 14 32H-14Z"/><path d="M-12-5L-27 20M12-5L27 18" stroke="#242a29" strokeWidth="6"/><path d="M-2-30L0-52 3-30Z"/></g><g transform="translate(1050 345)"><circle cx="0" cy="-20" r="9"/><path d="M-10-10L10-10 14 32H-14Z"/><path d="M-12-5L-27 20M12-5L27 18" stroke="#242a29" strokeWidth="6"/><path d="M-2-30L0-52 3-30Z"/></g></g>
        <path d="M0 0H1440V500H0Z" fill="none" stroke="#d8c29c" strokeOpacity=".16" strokeWidth="12"/>
      </svg>
      <div className="game-scene-vignette"/>
      <div className="capital-hotspots">
        {buildings.map((building) => <button key={building.id} className="capital-hotspot" style={{ left: building.left, top: building.top }} onClick={() => onNavigate?.(building.id)} aria-label={`${building.title} – ${building.subtitle}`}>
          <span className="capital-hotspot-seal">{building.symbol}</span><span className="capital-hotspot-copy"><strong>{building.title}</strong><small>{building.subtitle}</small></span>
        </button>)}
      </div>
      <div className="capital-scene-hint">CHỌN CÔNG TRÌNH ĐỂ MỞ KHU VỰC</div>
    </div>
  );
}
