import PhaserFortressScene from "./PhaserFortressScene";

type SceneDestination = "heroes" | "formation" | "campaign" | "world" | "equipment" | "quests" | "inventory" | "pvp" | "history";
type GameSceneProps = { compact?: boolean; onNavigate?: (destination: SceneDestination) => void };

const buildings: { id: SceneDestination; title: string; subtitle: string; left: string; top: string; symbol: string }[] = [
  { id: "heroes", title: "Tàng Kinh Các", subtitle: "Danh tướng", left: "18%", top: "46%", symbol: "將" },
  { id: "equipment", title: "Binh Khí Doanh", subtitle: "Trang bị", left: "34%", top: "57%", symbol: "兵" },
  { id: "formation", title: "Giáo Trường", subtitle: "Bố trận", left: "66%", top: "54%", symbol: "陣" },
  { id: "quests", title: "Nội Chính Phủ", subtitle: "Nhiệm vụ", left: "81%", top: "44%", symbol: "令" },
  { id: "inventory", title: "Quân Nhu Khố", subtitle: "Túi đồ", left: "49%", top: "71%", symbol: "庫" },
  { id: "campaign", title: "Cổng Xuất Chinh", subtitle: "Chiến dịch", left: "50%", top: "89%", symbol: "⚔" },
  { id: "world", title: "Đài Quan Thiên", subtitle: "Bản đồ thiên hạ", left: "9%", top: "23%", symbol: "地" },
  { id: "pvp", title: "Võ Đài Liên Quốc", subtitle: "Khiêu chiến", left: "91%", top: "24%", symbol: "戟" },
  { id: "history", title: "Chiến Công Các", subtitle: "Chiến sử", left: "87%", top: "75%", symbol: "錄" },
];

export default function GameScene({ compact = false, onNavigate }: GameSceneProps) {
  return (
    <div className={`game-scene ${compact ? "game-scene-compact" : ""}`} role="group" aria-label="Thành trì Hoa Linh 2.5D nhìn ngang">
      <PhaserFortressScene compact={compact} />
      <div className="game-scene-vignette" />
      <div className="capital-hotspots">
        {buildings.map((building) => (
          <button
            key={building.id}
            className="capital-hotspot"
            style={{ left: building.left, top: building.top }}
            onClick={() => onNavigate?.(building.id)}
            aria-label={`${building.title} – ${building.subtitle}`}
          >
            <span className="capital-hotspot-seal">{building.symbol}</span>
            <span className="capital-hotspot-copy">
              <strong>{building.title}</strong>
              <small>{building.subtitle}</small>
            </span>
          </button>
        ))}
      </div>
      <div className="capital-scene-hint">CHỌN CÔNG TRÌNH ĐỂ MỞ KHU VỰC</div>
    </div>
  );
}
