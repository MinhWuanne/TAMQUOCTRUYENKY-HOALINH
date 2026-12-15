import { useMemo, useState } from "react";

type Section = "overview" | "servers" | "config" | "master" | "economy" | "events" | "players" | "assets" | "access" | "audit";
const navigation: { group: string; items: { id: Section; label: string; icon: string; hint?: string }[] }[] = [
  { group: "OPERATIONS", items: [{ id: "overview", label: "Tổng quan", icon: "◫" }, { id: "servers", label: "Máy chủ & cụm", icon: "▤", hint: "4" }] },
  { group: "GAME MANAGEMENT", items: [{ id: "config", label: "Cấu hình hệ thống", icon: "⚙" }, { id: "master", label: "Dữ liệu nền", icon: "▦" }, { id: "economy", label: "Kinh tế & thương mại", icon: "◇" }, { id: "events", label: "Sự kiện & lịch trình", icon: "◷" }] },
  { group: "PLAYER SERVICES", items: [{ id: "players", label: "Tài khoản & người chơi", icon: "♙" }, { id: "assets", label: "Tài nguyên & ngôn ngữ", icon: "▧" }] },
  { group: "GOVERNANCE", items: [{ id: "access", label: "Phân quyền truy cập", icon: "⬡" }, { id: "audit", label: "Nhật ký & giám sát", icon: "≋" }] },
];
const titles: Record<Section, { title: string; subtitle: string }> = {
  overview: { title: "Tổng quan vận hành", subtitle: "Theo dõi tình trạng nền tảng và hoạt động máy chủ theo thời gian thực." },
  servers: { title: "Máy chủ & cụm", subtitle: "Quản lý vòng đời máy chủ, trạng thái dịch vụ và cấu hình triển khai." },
  config: { title: "Cấu hình hệ thống", subtitle: "Quản lý cấu hình tập trung, phiên bản và lịch sử phát hành." },
  master: { title: "Dữ liệu nền", subtitle: "Danh mục dữ liệu chuẩn được quản trị tập trung cho toàn bộ máy chủ." },
  economy: { title: "Kinh tế & thương mại", subtitle: "Quản trị tiền tệ, vật phẩm, cửa hàng và các quy tắc giao dịch." },
  events: { title: "Sự kiện & lịch trình", subtitle: "Lập lịch, phát hành và theo dõi các sự kiện trong trò chơi." },
  players: { title: "Tài khoản & người chơi", subtitle: "Tra cứu tài khoản, trạng thái nhân vật và hỗ trợ vận hành." },
  assets: { title: "Tài nguyên & ngôn ngữ", subtitle: "Quản lý gói tài nguyên, phiên bản và nội dung đa ngôn ngữ." },
  access: { title: "Phân quyền truy cập", subtitle: "Quản lý vai trò, quyền hạn và phạm vi thao tác quản trị." },
  audit: { title: "Nhật ký & giám sát", subtitle: "Theo dõi lịch sử thao tác, tác vụ nền và tín hiệu hệ thống." },
};
const servers = [
  { name: "Hoa Linh · Khởi Nguyên", code: "hl-prod-01", region: "Asia · Vietnam", status: "ONLINE", players: "1,284", cpu: 38, memory: 62, latency: "24 ms" },
  { name: "Hoa Linh · Thanh Long", code: "hl-prod-02", region: "Asia · Vietnam", status: "ONLINE", players: "986", cpu: 51, memory: 71, latency: "31 ms" },
  { name: "Hoa Linh · Bạch Hổ", code: "hl-prod-03", region: "Asia · Singapore", status: "MAINTENANCE", players: "—", cpu: 12, memory: 28, latency: "—" },
  { name: "Hoa Linh · Chu Tước", code: "hl-staging-01", region: "Staging · Internal", status: "ONLINE", players: "42", cpu: 17, memory: 34, latency: "8 ms" },
];
const activities = [
  { icon: "⚙", title: "Cấu hình combat được cập nhật", detail: "config.combat · v1.8.2", time: "2 phút trước", tone: "violet" },
  { icon: "♙", title: "Quản trị viên đăng nhập", detail: "ops.admin · 10.20.4.18", time: "18 phút trước", tone: "blue" },
  { icon: "◷", title: "Lịch bảo trì đã được tạo", detail: "hl-prod-03 · 02:00 UTC+7", time: "41 phút trước", tone: "amber" },
  { icon: "▤", title: "Sao lưu dữ liệu hoàn tất", detail: "backup · 4.2 GB", time: "1 giờ trước", tone: "green" },
];
function Status({ value }: { value: string }) {
  const maintenance = value === "MAINTENANCE";
  return <span className={`status-pill ${maintenance ? "maintenance" : "online"}`}><i />{maintenance ? "Bảo trì" : "Trực tuyến"}</span>;
}
function Metric({ label, value, change, icon, tone }: { label: string; value: string; change: string; icon: string; tone: string }) {
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className={`metric-icon ${tone}`}>{icon}</span></div><div className="metric-value">{value}</div><div className="metric-foot"><span className="metric-change">↗ {change}</span><span>so với 24 giờ trước</span></div></article>;
}
export default function App() {
  const [active, setActive] = useState<Section>("overview");
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState("24 giờ qua");
  const [notice, setNotice] = useState("");
  const page = titles[active];
  const filteredServers = useMemo(() => servers.filter(s => (s.name + s.code).toLowerCase().includes(query.toLowerCase())), [query]);
  const select = (id: Section) => { setActive(id); setNotice(""); };
  return <div className="admin-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><span>H</span></div><div><strong>HOA LINH</strong><small>GAME OPERATIONS</small></div></div>
      <div className="workspace-switch"><div className="workspace-avatar">HL</div><div className="workspace-copy"><strong>CTXD Mobile</strong><small>Production workspace</small></div><span className="chevron">⌄</span></div>
      <div className="nav-scroll">{navigation.map(group => <div className="nav-group" key={group.group}><div className="nav-heading">{group.group}</div>{group.items.map(item => <button key={item.id} className={`nav-item ${active === item.id ? "selected" : ""}`} onClick={() => select(item.id)}><span className="nav-icon">{item.icon}</span><span>{item.label}</span>{item.hint && <small>{item.hint}</small>}</button>)}</div>)}</div>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon">?</div><strong>Cần hỗ trợ vận hành?</strong><p>Xem tài liệu quản trị và quy trình xử lý sự cố.</p><button onClick={() => setNotice("Tài liệu vận hành sẽ được tích hợp ở giai đoạn tiếp theo.")}>Trung tâm trợ giúp <span>↗</span></button></div><div className="sidebar-user"><div className="user-avatar">AD</div><div><strong>System Admin</strong><small>Super Administrator</small></div><button aria-label="Tùy chọn tài khoản" onClick={() => setNotice("Quản lý hồ sơ quản trị sẽ được mở khi hoàn thiện xác thực.")}>•••</button></div></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="breadcrumbs"><span>CTXD MOBILE</span><b>/</b><strong>{page.title}</strong></div><div className="top-actions"><div className="environment"><i /> PRODUCTION</div><button className="icon-button" aria-label="Thông báo" onClick={() => setNotice("Bạn đang xem các thông báo vận hành mới nhất.")}>♧<span className="notification-dot" /></button><div className="top-divider" /><button className="profile-button" onClick={() => setNotice("Phiên quản trị mẫu · chưa kết nối hệ thống xác thực.")}><span className="user-avatar small">AD</span><span><strong>Admin</strong><small>Quản trị viên</small></span><b>⌄</b></button></div></header>
      <div className="page-content">
        <div className="page-heading"><div><div className="eyebrow">CONTROL CENTER <span>•</span> {active === "overview" ? "LIVE OVERVIEW" : "MANAGEMENT MODULE"}</div><h1>{page.title}</h1><p>{page.subtitle}</p></div><div className="heading-actions"><button className="button button-secondary" onClick={() => setNotice("Dữ liệu hiển thị hiện là dữ liệu mẫu phục vụ nghiệm thu giao diện.")}>↻ <span>Làm mới</span></button><button className="button button-primary" onClick={() => setNotice("Thao tác này sẽ được kết nối API sau khi hoàn thiện backend Admin.")}>＋ <span>{active === "overview" ? "Tạo tác vụ" : "Tạo mới"}</span></button></div></div>
        {notice && <div className="notice-banner"><span>ⓘ</span>{notice}<button onClick={() => setNotice("")}>×</button></div>}
        {active === "overview" ? <Overview period={period} setPeriod={setPeriod} onNavigate={select} /> : active === "servers" ? <section className="content-card server-card"><div className="card-heading"><div><h2>Danh sách máy chủ</h2><p>Thông tin trạng thái và mức sử dụng tài nguyên</p></div><div className="table-tools"><label className="search-box">⌕ <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm máy chủ..." /></label><button className="button button-secondary compact" onClick={() => setQuery("")}>Bộ lọc</button></div></div><ServerTable rows={filteredServers} /></section> : <ModulePlaceholder section={active} onAction={() => setNotice("Module đang ở trạng thái thiết kế giao diện. API và dữ liệu thật sẽ được triển khai sau khi nghiệm thu shell.")} />}
        <footer className="page-footer"><span>CTXD MOBILE ADMIN CONSOLE <b>·</b> BUILD 0.1.0-FOUNDATION</span><span><i /> ALL SYSTEMS NOMINAL <b>·</b> UTC+7</span></footer>
      </div>
    </main>
  </div>;
}
function Overview({ period, setPeriod, onNavigate }: { period: string; setPeriod: (v: string) => void; onNavigate: (s: Section) => void }) {
  return <>
    <div className="metrics-grid"><Metric label="Người chơi trực tuyến" value="2,312" change="+12.8%" icon="♙" tone="blue" /><Metric label="Máy chủ hoạt động" value="03 / 04" change="Ổn định" icon="▤" tone="green" /><Metric label="Yêu cầu API / phút" value="18.6K" change="+8.4%" icon="⌁" tone="violet" /><Metric label="Thời gian phản hồi" value="42 ms" change="−6.2%" icon="◷" tone="amber" /></div>
    <div className="overview-grid"><section className="content-card traffic-card"><div className="card-heading"><div><h2>Lưu lượng người chơi</h2><p>Số người chơi trực tuyến theo thời gian</p></div><select value={period} onChange={e => setPeriod(e.target.value)}><option>24 giờ qua</option><option>7 ngày qua</option><option>30 ngày qua</option></select></div><div className="chart-legend"><span><i className="legend-blue" /> Trực tuyến</span><span><i className="legend-muted" /> Trung bình</span></div><div className="chart-area"><div className="y-labels"><span>3K</span><span>2K</span><span>1K</span><span>0</span></div><div className="chart-main"><div className="grid-lines"><i/><i/><i/><i/></div><svg className="traffic-svg" viewBox="0 0 720 210" preserveAspectRatio="none" role="img" aria-label="Biểu đồ lưu lượng người chơi mẫu"><defs><linearGradient id="areaFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#547de8" stopOpacity=".28"/><stop offset="100%" stopColor="#547de8" stopOpacity="0"/></linearGradient></defs><path d="M0 164 C35 158 43 146 72 151 S120 126 144 135 S188 117 216 126 S255 100 288 112 S330 93 360 101 S398 76 432 88 S474 61 504 78 S550 54 576 66 S625 37 648 51 S689 27 720 35 L720 210 L0 210Z" fill="url(#areaFill)"/><path d="M0 164 C35 158 43 146 72 151 S120 126 144 135 S188 117 216 126 S255 100 288 112 S330 93 360 101 S398 76 432 88 S474 61 504 78 S550 54 576 66 S625 37 648 51 S689 27 720 35" fill="none" stroke="#6b91f4" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/><path d="M0 178 C80 174 120 169 180 165 S290 153 360 150 S480 139 540 135 S660 126 720 119" fill="none" stroke="#8490a8" strokeWidth="1.5" strokeDasharray="5 5" vectorEffect="non-scaling-stroke"/></svg><div className="x-labels"><span>00:00</span><span>04:00</span><span>08:00</span><span>12:00</span><span>16:00</span><span>20:00</span><span>23:59</span></div></div></div></section>
    <section className="content-card health-card"><div className="card-heading"><div><h2>Sức khỏe hệ thống</h2><p>Tình trạng dịch vụ cốt lõi</p></div><span className="health-summary"><i/> Bình thường</span></div><div className="health-list">{[{name:"Game API Gateway",meta:"api-gateway · port 3000",latency:"28 ms"},{name:"Identity Service",meta:"identity · internal",latency:"16 ms"},{name:"World Service",meta:"world · internal",latency:"34 ms"},{name:"Database Cluster",meta:"mysql-primary · cluster A",latency:"5 ms"},{name:"Cache Layer",meta:"redis · cluster A",latency:"2 ms"}].map(x=><div className="health-row" key={x.name}><span className="health-check">✓</span><div><strong>{x.name}</strong><small>{x.meta}</small></div><span className="latency">{x.latency}</span></div>)}</div><button className="text-link" onClick={() => onNavigate("servers")}>Xem chi tiết máy chủ <b>→</b></button></section></div>
    <section className="content-card fleet-card"><div className="card-heading"><div><h2>Máy chủ & cụm</h2><p>Tổng quan các môi trường đang được quản lý</p></div><button className="text-link" onClick={() => onNavigate("servers")}>Tất cả máy chủ <b>→</b></button></div><ServerTable rows={servers.slice(0,3)} compact /></section>
    <div className="bottom-grid"><section className="content-card"><div className="card-heading"><div><h2>Hoạt động gần đây</h2><p>Các sự kiện quản trị mới nhất</p></div><button className="text-link" onClick={() => onNavigate("audit")}>Nhật ký <b>→</b></button></div><div className="activity-list">{activities.map((a,i)=><div className="activity-row" key={i}><span className={`activity-icon ${a.tone}`}>{a.icon}</span><div><strong>{a.title}</strong><small>{a.detail}</small></div><time>{a.time}</time></div>)}</div></section><section className="content-card quick-card"><div className="card-heading"><div><h2>Truy cập nhanh</h2><p>Các tác vụ quản trị thường dùng</p></div></div><div className="quick-links"><button onClick={() => onNavigate("config")}><span className="quick-icon violet">⚙</span><span><strong>Cấu hình hệ thống</strong><small>Tham số và phiên bản</small></span><b>→</b></button><button onClick={() => onNavigate("events")}><span className="quick-icon amber">◷</span><span><strong>Lịch sự kiện</strong><small>Lịch chạy và phát hành</small></span><b>→</b></button><button onClick={() => onNavigate("players")}><span className="quick-icon blue">♙</span><span><strong>Tra cứu người chơi</strong><small>Tài khoản và nhân vật</small></span><b>→</b></button></div></section></div>
  </>;
}
function ServerTable({ rows, compact = false }: { rows: typeof servers; compact?: boolean }) {
  return <div className="table-wrap"><table><thead><tr><th>MÁY CHỦ</th><th>TRẠNG THÁI</th><th>NGƯỜI CHƠI</th><th>CPU</th><th>BỘ NHỚ</th><th>ĐỘ TRỄ</th>{!compact && <th>KHU VỰC</th>}</tr></thead><tbody>{rows.map(s=><tr key={s.code}><td><div className="server-name">{s.name}<small>{s.code}</small></div></td><td><Status value={s.status}/></td><td className="numeric">{s.players}</td><td><div className="resource-cell"><span>{s.cpu}%</span><i><b style={{width:`${s.cpu}%`}}/></i></div></td><td><div className="resource-cell"><span>{s.memory}%</span><i><b className={s.memory>70?"warning":""} style={{width:`${s.memory}%`}}/></i></div></td><td className="numeric">{s.latency}</td>{!compact && <td className="region-cell">{s.region}</td>}</tr>)}</tbody></table>{rows.length===0&&<div className="empty-state">Không tìm thấy máy chủ phù hợp.</div>}</div>;
}
function ModulePlaceholder({ section, onAction }: { section: Section; onAction: () => void }) {
  const content: Record<Exclude<Section,"overview"|"servers">, { tag:string; title:string; description:string; items:string[] }> = {
    config:{tag:"CONFIGURATION MANAGEMENT",title:"Configuration Center",description:"Một nguồn cấu hình chuẩn, có kiểm soát phiên bản và quy trình phát hành an toàn.",items:["Cấu hình theo môi trường và máy chủ","So sánh thay đổi giữa các phiên bản","Phê duyệt, phát hành và rollback","Lịch sử chỉnh sửa và người thực hiện"]},
    master:{tag:"MASTER DATA",title:"Master Data Inventory",description:"Danh mục dữ liệu nền có schema, trạng thái và nguồn gốc rõ ràng.",items:["Danh mục và schema dữ liệu","Kiểm tra tính toàn vẹn tham chiếu","Import / export có kiểm soát","Phiên bản dữ liệu nền"]},
    economy:{tag:"ECONOMY & COMMERCE",title:"Economy Operations",description:"Không gian quản trị các quy tắc kinh tế, cửa hàng và giao dịch.",items:["Tiền tệ và nguồn phát sinh","Vật phẩm và quy tắc sở hữu","Cửa hàng và gói bán","Giới hạn giao dịch và chống lạm phát"]},
    events:{tag:"EVENT SCHEDULER",title:"Event & Scheduling",description:"Lập lịch sự kiện theo múi giờ, máy chủ và điều kiện kích hoạt.",items:["Lịch sự kiện theo máy chủ","Quy tắc kích hoạt và kết thúc","Kiểm tra xung đột lịch","Theo dõi trạng thái thực thi"]},
    players:{tag:"PLAYER OPERATIONS",title:"Account & Player Support",description:"Công cụ tra cứu và hỗ trợ người chơi với đầy đủ dấu vết kiểm toán.",items:["Tra cứu tài khoản và nhân vật","Trạng thái đăng nhập và phiên","Lịch sử giao dịch và hoạt động","Thao tác hỗ trợ có phân quyền"]},
    assets:{tag:"ASSET & LOCALIZATION",title:"Asset Management",description:"Quản trị tài nguyên, gói phát hành và nội dung bản địa hóa.",items:["Kho tài nguyên và manifest","Phiên bản gói client","Quản lý chuỗi đa ngôn ngữ","Kiểm tra thiếu và trùng tài nguyên"]},
    access:{tag:"IDENTITY & ACCESS",title:"Access Control",description:"Mô hình RBAC với quyền tối thiểu và phạm vi thao tác tách biệt.",items:["Người dùng quản trị","Vai trò và quyền hạn","Phạm vi theo môi trường / máy chủ","Phiên đăng nhập và chính sách bảo mật"]},
    audit:{tag:"AUDIT & OBSERVABILITY",title:"Audit & Observability",description:"Tập trung nhật ký quản trị, tác vụ nền và tín hiệu vận hành.",items:["Nhật ký thao tác quản trị","Theo dõi tác vụ nền","Cảnh báo và sự cố","Truy vấn theo người dùng / thời gian"]},
  };
  const data=content[section as keyof typeof content];
  return <section className="module-stage"><div className="module-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="module-glyph">{navigation.flatMap(g=>g.items).find(x=>x.id===section)?.icon}</div><span className="orbit-dot dot-one"/><span className="orbit-dot dot-two"/></div><div className="module-copy"><div className="eyebrow">{data.tag}</div><h2>{data.title}</h2><p>{data.description}</p><div className="module-features">{data.items.map((item,i)=><div key={item}><span>0{i+1}</span>{item}</div>)}</div><div className="module-note"><span>✦</span><div><strong>Foundation phase</strong><small>Giao diện và cấu trúc module đang được xây dựng. Chưa kết nối dữ liệu vận hành thật.</small></div></div><button className="button button-primary" onClick={onAction}>Xem trạng thái triển khai <span>→</span></button></div></section>;
}
