import { useEffect, useMemo, useState } from "react";
import "./admin.css";

type PageId = "overview" | "players" | "roulette" | "month" | "chariot" | "vip" | "servers" | "audit";
type Row = Record<string, string | number>;
type LivePage = "players" | "roulette" | "vip";
type LivePayload = { source: "CTXD_READ_ONLY"; serverLabel: string; page: number; pageSize: number; total: number; items: Row[] };

const nav: { group: string; items: { id: PageId; label: string; icon: string }[] }[] = [
  { group: "TỔNG QUAN", items: [{ id: "overview", label: "Bảng điều khiển", icon: "◫" }] },
  { group: "QUẢN LÝ NGƯỜI CHƠI", items: [
    { id: "players", label: "Tài khoản & nhân vật", icon: "♙" },
    { id: "vip", label: "VIP", icon: "✦" },
    { id: "month", label: "Thẻ tháng", icon: "▣" },
    { id: "roulette", label: "Vòng quay", icon: "◉" },
    { id: "chariot", label: "Chiến xa", icon: "⚑" },
  ] },
  { group: "VẬN HÀNH", items: [
    { id: "servers", label: "Máy chủ & cấu hình", icon: "▤" },
    { id: "audit", label: "Nhật ký quản trị", icon: "≡" },
  ] },
];

const pageMeta: Record<PageId, { title: string; subtitle: string; eyebrow: string }> = {
  overview: { title: "Bảng điều khiển", subtitle: "Tổng quan vận hành hệ thống Tam Quốc Truyền Kỳ.", eyebrow: "TỔNG QUAN HỆ THỐNG" },
  players: { title: "Tài khoản & nhân vật", subtitle: "Tra cứu người chơi và theo dõi trạng thái nhân vật.", eyebrow: "PLAYER MANAGEMENT" },
  roulette: { title: "Quản lý vòng quay", subtitle: "Theo dõi lượt quay hiện có và tổng lượt quay của nhân vật.", eyebrow: "DRAW MANAGEMENT" },
  month: { title: "Thẻ tháng", subtitle: "Theo dõi trạng thái thẻ 7 ngày và 30 ngày.", eyebrow: "MONTH CARD" },
  chariot: { title: "Quản lý chiến xa", subtitle: "Tra cứu chiến xa và các chỉ số tư chất.", eyebrow: "CHARIOT MANAGEMENT" },
  vip: { title: "Quản lý VIP", subtitle: "Tra cứu và quản lý cấp VIP của nhân vật.", eyebrow: "VIP MANAGEMENT" },
  servers: { title: "Máy chủ & cấu hình", subtitle: "Theo dõi trạng thái cụm máy chủ và cấu hình vận hành.", eyebrow: "SERVER OPERATIONS" },
  audit: { title: "Nhật ký quản trị", subtitle: "Theo dõi các thao tác quản trị và thay đổi dữ liệu.", eyebrow: "AUDIT TRAIL" },
};

const players: Row[] = [
  { id: "100001", name: "Long Hổ", server: "S1 · Hoa Linh", nation: "Ngụy", level: 86, status: "Đang hoạt động", power: "1.28M", vip: 8 },
  { id: "100002", name: "Thanh Vân", server: "S1 · Hoa Linh", nation: "Thục", level: 79, status: "Ngoại tuyến", power: "940K", vip: 6 },
  { id: "100003", name: "Vô Danh", server: "S2 · Khai Nguyên", nation: "Ngô", level: 92, status: "Đang hoạt động", power: "1.76M", vip: 10 },
  { id: "100004", name: "Bạch Mã", server: "S1 · Hoa Linh", nation: "Ngụy", level: 51, status: "Bị khóa", power: "320K", vip: 3 },
  { id: "100005", name: "Phượng Minh", server: "S3 · Xích Bích", nation: "Thục", level: 68, status: "Ngoại tuyến", power: "710K", vip: 5 },
  { id: "100006", name: "Tử Long", server: "S2 · Khai Nguyên", nation: "Ngô", level: 99, status: "Đang hoạt động", power: "2.14M", vip: 12 },
];

const data: Record<Exclude<PageId, "overview" | "players" | "servers" | "audit">, Row[]> = {
  roulette: [
    { id: "100001", name: "Long Hổ", total: 126, available: 8, server: "S1 · Hoa Linh" },
    { id: "100002", name: "Thanh Vân", total: 82, available: 3, server: "S1 · Hoa Linh" },
    { id: "100003", name: "Vô Danh", total: 204, available: 16, server: "S2 · Khai Nguyên" },
    { id: "100005", name: "Phượng Minh", total: 47, available: 0, server: "S3 · Xích Bích" },
  ],
  month: [
    { id: "100001", name: "Long Hổ", server: "S1 · Hoa Linh", card: "30 ngày", activated: "2026-12-01", expires: "2026-12-31", state: "Còn hạn" },
    { id: "100002", name: "Thanh Vân", server: "S1 · Hoa Linh", card: "7 ngày", activated: "2026-11-20", expires: "2026-11-27", state: "Hết hạn" },
    { id: "100003", name: "Vô Danh", server: "S2 · Khai Nguyên", card: "30 ngày", activated: "2026-12-10", expires: "2027-01-09", state: "Còn hạn" },
  ],
  chariot: [
    { id: "CH-001", name: "Long Hổ", server: "S1 · Hoa Linh", vehicle: "Xích Thố", level: 50, attack: 1180, defense: 1160, hp: 1200 },
    { id: "CH-002", name: "Thanh Vân", server: "S1 · Hoa Linh", vehicle: "Đích Lư", level: 50, attack: 1200, defense: 1200, hp: 1190 },
    { id: "CH-003", name: "Vô Danh", server: "S2 · Khai Nguyên", vehicle: "Hoàng Phi Điện", level: 50, attack: 1170, defense: 1200, hp: 1200 },
  ],
  vip: [
    { id: "100001", name: "Long Hổ", vip: 8, server: "S1 · Hoa Linh", level: 86 },
    { id: "100002", name: "Thanh Vân", vip: 6, server: "S1 · Hoa Linh", level: 79 },
    { id: "100003", name: "Vô Danh", vip: 10, server: "S2 · Khai Nguyên", level: 92 },
    { id: "100004", name: "Bạch Mã", vip: 3, server: "S1 · Hoa Linh", level: 51 },
  ],
};

const columns: Record<"players" | "roulette" | "month" | "chariot" | "vip", { key: string; label: string }[]> = {
  players: [{ key: "id", label: "PLAYER ID" }, { key: "name", label: "NHÂN VẬT" }, { key: "server", label: "MÁY CHỦ" }, { key: "nation", label: "QUỐC GIA" }, { key: "level", label: "CẤP" },  { key: "status", label: "TRẠNG THÁI" }, { key: "vip", label: "VIP" }],
  roulette: [{ key: "id", label: "PLAYER ID" }, { key: "name", label: "NHÂN VẬT" }, { key: "server", label: "MÁY CHỦ" }, { key: "total", label: "TỔNG LƯỢT" }, { key: "available", label: "LƯỢT HIỆN CÓ" }],
  month: [{ key: "id", label: "PLAYER ID" }, { key: "name", label: "NHÂN VẬT" }, { key: "card", label: "LOẠI THẺ" }, { key: "activated", label: "NGÀY KÍCH HOẠT" }, { key: "expires", label: "NGÀY HẾT HẠN" }, { key: "state", label: "TRẠNG THÁI" }],
  chariot: [{ key: "id", label: "BAG VID" }, { key: "name", label: "NHÂN VẬT" }, { key: "vehicle", label: "CHIẾN XA" }, { key: "level", label: "CẤP NÂNG" }, { key: "attack", label: "TƯ CHẤT CÔNG" }, { key: "defense", label: "TƯ CHẤT THỦ" }, { key: "hp", label: "TƯ CHẤT HP" }],
  vip: [{ key: "id", label: "PLAYER ID" }, { key: "name", label: "NHÂN VẬT" }, { key: "server", label: "MÁY CHỦ" }, { key: "level", label: "CẤP NHÂN VẬT" }, { key: "vip", label: "VIP LEVEL" }],
};

function Status({ value }: { value: string | number }) {
  const v = String(value);
  const kind = v.includes("hoạt động") || v.includes("mở") || v === "Còn hạn" ? "good" : v === "Bị khóa" || v === "Hết hạn" ? "bad" : "muted";
  return <span className={`status-pill ${kind}`}><i />{v}</span>;
}

export default function AdminApp({ admin, onLogout }: { admin: { displayName: string; email: string; role: string }; onLogout: () => void }) {
  const [page, setPage] = useState<PageId>("overview");
  const [query, setQuery] = useState("");
  const [serverFilter, setServerFilter] = useState("Tất cả máy chủ");
  const [toast, setToast] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);
  const [selectedRow, setSelectedRow] = useState<Row | null>(null);
  const [selectedRowIsLive, setSelectedRowIsLive] = useState(false);
  const [liveRows, setLiveRows] = useState<Row[]>([]);
  const [liveTotal, setLiveTotal] = useState(0);
  const [liveServerLabel, setLiveServerLabel] = useState("");
  const [liveState, setLiveState] = useState<"idle" | "loading" | "live" | "unavailable">("idle");
  const [liveError, setLiveError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const pageSize = 5;
  const meta = pageMeta[page];

  useEffect(() => {
    if (page !== "players" && page !== "roulette" && page !== "vip") { setLiveState("idle"); return; }
    const controller = new AbortController();
    const endpoint: LivePage = page;
    const params = new URLSearchParams({ page: String(pageNumber), limit: String(pageSize), q: query });
    setLiveState("loading");
    setLiveError("");
    fetch(`/api/admin/${endpoint}?${params.toString()}`, { credentials: "include", signal: controller.signal })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.message || "Chưa thể đọc dữ liệu CTXD.");
        return body as LivePayload;
      })
      .then((body) => {
        if (body.source !== "CTXD_READ_ONLY" || !Array.isArray(body.items)) throw new Error("Phản hồi dữ liệu CTXD không hợp lệ.");
        setLiveRows(body.items);
        setLiveTotal(Number(body.total) || 0);
        setLiveServerLabel(body.serverLabel || "CTXD");
        setLiveState("live");
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setLiveRows([]);
        setLiveState("unavailable");
        setLiveError(reason instanceof Error ? reason.message : "Không thể kết nối nguồn dữ liệu CTXD.");
      });
    return () => controller.abort();
  }, [page, pageNumber, query, refreshKey]);

  const rows = useMemo(() => {
    if (page === "players") return liveState === "live" || liveState === "loading" ? liveRows : players;
    if (page === "roulette") return liveState === "live" || liveState === "loading" ? liveRows : data.roulette;
    if (page === "vip") return liveState === "live" || liveState === "loading" ? liveRows : data.vip;
    if (page === "month" || page === "chariot") return data[page];
    return [];
  }, [page, liveState, liveRows]);
  const filteredRows = useMemo(() => rows.filter((row) => {
    const text = Object.values(row).join(" ").toLowerCase();
    const serverOk = serverFilter === "Tất cả máy chủ" || String(row.server ?? "").includes(serverFilter);
    return text.includes(query.toLowerCase()) && serverOk;
  }), [rows, query, serverFilter]);
  // Live pages are paginated by the CTXD API; demo pages are paginated locally.
  const resultCount = liveState === "live" && (page === "players" || page === "roulette" || page === "vip") ? liveTotal : filteredRows.length;
  const safePageNumber = Math.min(pageNumber, Math.max(1, Math.ceil(resultCount / pageSize)));

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  }

  const pageCount = Math.max(1, Math.ceil(resultCount / pageSize));
  const visibleRows = liveState === "live" && (page === "players" || page === "roulette" || page === "vip")
    ? filteredRows
    : filteredRows.slice((safePageNumber - 1) * pageSize, safePageNumber * pageSize);
  const selectPage = (id: PageId) => { setPage(id); setQuery(""); setServerFilter("Tất cả máy chủ"); setPageNumber(1); setSelectedRow(null); };
  const exportRows = () => {
    if (!filteredRows.length) { notify("Không có dữ liệu để xuất."); return; }
    const headers = columns[page as keyof typeof columns];
    const csv = [headers.map((column) => column.label).join(","), ...filteredRows.map((row) => headers.map((column) => `"${String(row[column.key] ?? "").replace(/"/g, "\"\"")}"`).join(","))].join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url; const isLiveExport = liveState === "live" && (page === "players" || page === "roulette" || page === "vip");
    anchor.download = `ctxd-${page}-${isLiveExport ? "readonly-page" : "demo"}.csv`; anchor.click(); URL.revokeObjectURL(url);
    notify(isLiveExport ? "Đã xuất CSV trang dữ liệu CTXD đang hiển thị." : "Đã xuất dữ liệu minh họa CSV.");
  };

  return (
    <div className={`admin-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="brand-seal">魏</div>
          <div className="brand-copy"><strong>TAM QUỐC</strong><small>TRUYỀN KỲ · GM CONSOLE</small></div>
          <button className="sidebar-toggle" onClick={() => setCollapsed(!collapsed)} aria-label="Thu gọn menu">☰</button>
        </div>
        <div className="admin-profile"><div className="profile-avatar">GM</div><div className="profile-copy"><strong>{admin.displayName}</strong><small>{admin.role}</small></div><span className="online-dot" /></div>
        <nav className="admin-nav">
          {nav.map((group) => <div className="nav-group" key={group.group}>
            <div className="nav-caption">{group.group}</div>
            {group.items.map((item) => <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} onClick={() => selectPage(item.id)}><span className="nav-icon">{item.icon}</span><span>{item.label}</span>{page === item.id && <b />}</button>)}
          </div>)}
        </nav>
        <div className="sidebar-bottom"><div className="connection-mark"><i /> MÔI TRƯỜNG DEMO</div><small>CTXD WEB · ADMIN FOUNDATION</small></div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="breadcrumb">HỆ THỐNG <span>/</span> {meta.eyebrow}</div>
          <div className="topbar-right"><span className="demo-label"><i /> {liveState === "live" && (page === "players" || page === "roulette" || page === "vip") ? "CTXD · READ ONLY" : "DỮ LIỆU MINH HỌA"}</span><div className="topbar-divider" /><button className="icon-button" onClick={() => notify("Chưa kết nối hệ thống thông báo.")} aria-label="Thông báo">♧</button><div className="topbar-user"><div className="mini-avatar">GM</div><span>{admin.email}</span><button className="logout-button" onClick={onLogout}>Đăng xuất</button></div></div>
        </header>

        <div className="admin-content">
          <div className="page-heading"><div><div className="eyebrow">{meta.eyebrow}</div><h1>{meta.title}</h1><p>{meta.subtitle}</p></div><div className="heading-actions"><span className="date-chip">◷ &nbsp; {new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" }).format(new Date())}</span><button className="outline-button" onClick={() => { if (page === "players" || page === "roulette" || page === "vip") setRefreshKey((key) => key + 1); else notify("Phân hệ này chưa có adapter dữ liệu trực tiếp."); }}>↻ &nbsp; Làm mới</button></div></div>
          <div className="demo-warning"><span>ⓘ</span><div><strong>{liveState === "live" && (page === "players" || page === "roulette" || page === "vip") ? "Đã kết nối dữ liệu CTXD chỉ đọc" : "Chế độ dữ liệu minh họa"}</strong><p>{liveState === "live" && (page === "players" || page === "roulette" || page === "vip") ? `Nguồn: ${liveServerLabel}. Chỉ đọc dữ liệu; mọi thao tác thay đổi vẫn bị khóa.` : "Các phân hệ chưa có adapter đã xác minh vẫn dùng dữ liệu mẫu. Không có thao tác ghi vào database game gốc."}</p></div><span className="warning-tag">{liveState === "live" && (page === "players" || page === "roulette" || page === "vip") ? "LIVE · READ ONLY" : "DEMO"}</span></div>
          {liveState === "unavailable" && (page === "players" || page === "roulette" || page === "vip") && <div className="live-error" role="status">{liveError} Đang hiển thị dữ liệu mẫu để giữ giao diện hoạt động.</div>}

          {page === "overview" && <Overview onNavigate={selectPage} />}
          {page === "servers" && <Servers onNotify={notify} />}
          {page === "audit" && <Audit />}
          {(page === "players" || page === "roulette" || page === "month" || page === "chariot" || page === "vip") && <section className="data-section">
            <div className="section-toolbar"><div><h2>{page === "players" ? "Danh sách nhân vật" : meta.title}</h2><p>{liveState === "live" && (page === "players" || page === "roulette" || page === "vip") ? `${liveTotal.toLocaleString("vi-VN")} bản ghi · ${liveServerLabel} · nguồn CTXD chỉ đọc` : `${filteredRows.length} bản ghi mẫu phù hợp · chưa có dữ liệu CTXD`}</p></div><div className="toolbar-actions"><div className="search-box"><span>⌕</span><input value={query} onChange={(e) => { setQuery(e.target.value); setPageNumber(1); }} placeholder="Tìm theo tên hoặc ID..." /></div>{liveState !== "live" && <select value={serverFilter} onChange={(e) => { setServerFilter(e.target.value); setPageNumber(1); }}><option>Tất cả máy chủ</option><option>S1</option><option>S2</option><option>S3</option></select>}<button className="gold-button" onClick={exportRows}>⇩ <span>Xuất CSV</span></button></div></div>
            <div className="table-wrap"><table><thead><tr>{columns[page].map((col) => <th key={col.key}>{col.label}</th>)}<th>THAO TÁC</th></tr></thead><tbody>
              {visibleRows.map((row, index) => <tr key={String(row.id) + index}>{columns[page].map((col) => <td key={col.key}>{col.key === "status" || col.key === "state" ? <Status value={row[col.key]} /> : col.key === "vip" ? <span className="vip-value">✦ {row[col.key]}</span> : <span className={col.key === "id" ? "mono" : ""}>{row[col.key]}</span>}</td>)}<td><button className="row-action" onClick={() => { setSelectedRow(row); setSelectedRowIsLive(liveState === "live" && (page === "players" || page === "roulette" || page === "vip")); }}>Chi tiết ↗</button></td></tr>)}
              {filteredRows.length === 0 && <tr><td colSpan={columns[page].length + 1} className="empty-cell">{liveState === "loading" ? "Đang tải dữ liệu từ CTXD..." : "Không tìm thấy dữ liệu phù hợp."}</td></tr>}
            </tbody></table></div>
            <div className="table-footer"><span>Đang hiển thị {resultCount === 0 ? 0 : (safePageNumber - 1) * pageSize + 1}–{Math.min(safePageNumber * pageSize, resultCount)} / {resultCount} bản ghi · {liveState === "live" && (page === "players" || page === "roulette" || page === "vip") ? "CTXD READ ONLY" : "DEMO"}</span><div><button disabled={safePageNumber <= 1} onClick={() => setPageNumber((n) => Math.max(1, n - 1))}>‹</button><button className="current-page">{safePageNumber} / {pageCount}</button><button disabled={safePageNumber >= pageCount} onClick={() => setPageNumber((n) => Math.min(pageCount, n + 1))}>›</button></div></div>
          </section>}
          <footer className="admin-footer"><span>© 2026 TAM QUỐC TRUYỀN KỲ · HOA LINH</span><span>WEB GM FOUNDATION <b>v0.1.0</b></span></footer>
        </div>
      </main>
      {selectedRow && <div className="detail-backdrop" role="presentation" onClick={() => setSelectedRow(null)}><section className="detail-dialog" role="dialog" aria-modal="true" aria-label="Chi tiết bản ghi" onClick={(event) => event.stopPropagation()}><div className="panel-title"><div><span className="eyebrow">{selectedRowIsLive ? "CTXD READ ONLY" : "DEMO RECORD"}</span><h2>Chi tiết bản ghi</h2></div><button className="icon-button" onClick={() => setSelectedRow(null)} aria-label="Đóng">×</button></div><p className="detail-notice">{selectedRowIsLive ? "Bản ghi đọc trực tiếp từ database CTXD qua tài khoản chỉ đọc. Không thể chỉnh sửa tại đây." : "Đây là dữ liệu minh họa, không phải dữ liệu từ máy chủ CTXD."}</p><dl className="detail-grid">{Object.entries(selectedRow).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>)}</dl><button className="gold-button" onClick={() => setSelectedRow(null)}>Đóng</button></section></div>}
      {toast && <div className="admin-toast"><span>ⓘ</span>{toast}</div>}
    </div>
  );
}

function Overview({ onNavigate }: { onNavigate: (id: PageId) => void }) {
  const [summary, setSummary] = useState<{ serverLabel: string; totalPlayers: number; lockedAccounts: number; vip5Plus: number } | null>(null);
  const [health, setHealth] = useState<{ gmDatabase: string; ctxdReadOnlyDatabase: string; ctxdServerLabel: string | null } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    fetch("/api/admin/overview", { credentials: "include" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.message || "Chưa đọc được thống kê CTXD.");
        return body;
      })
      .then((stats) => { if (active && stats.source === "CTXD_READ_ONLY") setSummary(stats); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Không thể tải thống kê CTXD."); });
    fetch("/api/admin/health", { credentials: "include" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.message || "Chưa đọc được trạng thái kết nối.");
        return body;
      })
      .then((status) => { if (active) setHealth(status); })
      .catch(() => { if (active) setHealth({ gmDatabase: "unknown", ctxdReadOnlyDatabase: "disconnected", ctxdServerLabel: null }); });
    return () => { active = false; };
  }, []);

  const connected = health?.ctxdReadOnlyDatabase === "connected";
  const dbState = connected ? "Kết nối" : health?.ctxdReadOnlyDatabase === "disconnected" ? "Mất kết nối" : "Chưa cấu hình";
  return <>
    <div className="stats-grid">
      <Stat label="TỔNG NHÂN VẬT" value={summary ? summary.totalPlayers.toLocaleString("vi-VN") : "—"} delta={summary ? summary.serverLabel : "Chờ CTXD read-only"} icon="♙" tone="gold" />
      <Stat label="TÀI KHOẢN BỊ KHÓA" value={summary ? summary.lockedAccounts.toLocaleString("vi-VN") : "—"} delta="player.status = 1" icon="⊘" tone="red" />
      <Stat label="VIP LEVEL 5+" value={summary ? summary.vip5Plus.toLocaleString("vi-VN") : "—"} delta="player.vip_lv ≥ 5" icon="✦" tone="blue" />
      <Stat label="CTXD DATABASE" value={dbState} delta="Kết nối SQL · không phải JVM health" icon="◉" tone={connected ? "green" : "red"} />
    </div>
    <div className="overview-grid">
      <section className="panel server-overview"><div className="panel-title"><div><span className="eyebrow">DATA SOURCE</span><h2>Nguồn dữ liệu game</h2></div><button className="text-link" onClick={() => onNavigate("servers")}>Chi tiết →</button></div>
        <div className="server-row"><div className="server-code">DB</div><div className="server-name"><strong>{health?.ctxdServerLabel || summary?.serverLabel || "Chưa cấu hình"}</strong><small>Database CTXD · tài khoản SELECT-only</small></div><Status value={connected ? "Đã kết nối" : dbState} /></div>
        <p className="source-note">Kết nối database không xác nhận tiến trình Java, trạng thái online hoặc tải CPU/RAM của máy chủ game.</p>
      </section>
      <section className="panel quick-actions"><div className="panel-title"><div><span className="eyebrow">QUICK ACCESS</span><h2>Truy cập nhanh</h2></div></div>
        {[["players","♙","Tra cứu người chơi","Dữ liệu player chỉ đọc"],["roulette","◉","Vòng quay","Tổng lượt và lượt còn lại"],["vip","✦","Quản lý VIP","Hiện vẫn là giao diện demo"],["month","▣","Thẻ tháng","Chưa kết nối adapter"]].map(([id,icon,title,desc]) => <button className="quick-link" key={id} onClick={() => onNavigate(id as PageId)}><span className="quick-icon">{icon}</span><span><strong>{title}</strong><small>{desc}</small></span><b>→</b></button>)}
      </section>
    </div>
    <section className="panel activity-panel"><div className="panel-title"><div><span className="eyebrow">ADMIN AUDIT</span><h2>Nhật ký quản trị</h2></div><button className="text-link" onClick={() => onNavigate("audit")}>Mở nhật ký →</button></div>
      <div className="activity-list"><div className="activity-row"><span className="activity-dot gold" /><time>—</time><div><strong>Nhật ký xác thực GM</strong><small>Ghi nhận đăng nhập/đăng xuất trong database GM riêng.</small></div><span className="activity-demo">AUDIT</span></div><div className="activity-row"><span className="activity-dot blue" /><time>—</time><div><strong>Hoạt động gameplay</strong><small>Chưa có adapter nhật ký hành động người chơi từ Java server.</small></div><span className="activity-demo">N/A</span></div></div>
    </section>
    {error && <div className="live-error">{error} · Các chỉ số chưa được tải từ database CTXD.</div>}
  </>;
}
function Stat({ label, value, delta, icon, tone }: { label: string; value: string; delta: string; icon: string; tone: string }) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><i className={tone}>{icon}</i></div><strong>{value}</strong><small>{delta}</small></div>;
}
function Activity({ time, title, detail, tone }: { time: string; title: string; detail: string; tone: string }) {
  return <div className="activity-row"><span className={`activity-dot ${tone}`} /><time>{time}</time><div><strong>{title}</strong><small>{detail}</small></div><span className="activity-demo">DEMO</span></div>;
}
function Servers({ onNotify }: { onNotify: (message: string) => void }) {
  const [health, setHealth] = useState<{ ctxdReadOnlyDatabase: string; ctxdServerLabel: string | null } | null>(null);
  const [openTimeUnix, setOpenTimeUnix] = useState<number | null>(null);
  const [configError, setConfigError] = useState("");
  useEffect(() => {
    let active = true;
    fetch("/api/admin/health", { credentials: "include" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.message || "Không đọc được trạng thái database.");
        return body;
      })
      .then((status) => { if (active) setHealth(status); })
      .catch(() => { if (active) setHealth({ ctxdReadOnlyDatabase: "disconnected", ctxdServerLabel: null }); });
    fetch("/api/admin/server-config", { credentials: "include" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.message || "Không đọc được cấu hình ngày mở server.");
        return body;
      })
      .then((config) => { if (active) setOpenTimeUnix(typeof config.openTimeUnix === "number" ? config.openTimeUnix : null); })
      .catch((reason: unknown) => { if (active) setConfigError(reason instanceof Error ? reason.message : "Không thể đọc cấu hình server."); });
    return () => { active = false; };
  }, []);
  const state = health?.ctxdReadOnlyDatabase === "connected" ? "Đã kết nối" : health?.ctxdReadOnlyDatabase === "disconnected" ? "Mất kết nối" : "Chưa cấu hình";
  return <section className="data-section"><div className="section-toolbar"><div><h2>Nguồn dữ liệu máy chủ</h2><p>Chỉ kiểm tra kết nối database; chưa điều khiển hoặc giám sát tiến trình Java.</p></div><span className="readonly-tag">READ ONLY</span></div>
    <div className="server-cards"><article className="server-card"><div className="server-card-head"><span className="server-code">DB</span><Status value={state} /></div><h3>{health?.ctxdServerLabel || "CTXD game database"}</h3><p>MySQL · SELECT-only adapter</p><div className="server-online"><strong>{health?.ctxdReadOnlyDatabase === "connected" ? "OK" : "—"}</strong><span>Database connection</span></div><p className="source-note">Ngày mở server (server_config.time): <strong>{openTimeUnix ? new Date(openTimeUnix * 1000).toLocaleDateString("vi-VN") : "Chưa có dữ liệu"}</strong></p>{configError && <p className="source-note">{configError}</p>}<p className="source-note">Không có thông tin xác thực về JVM health, game port, online count, CPU/RAM hoặc trạng thái bảo trì.</p><button className="row-action" onClick={() => onNotify("Trạng thái được kiểm tra khi mở trang; chưa có quyền điều khiển tiến trình game.")}>Giới hạn tích hợp →</button></article></div>
  </section>;
}
function Audit() {
  const [events, setEvents] = useState<Array<{ id: string; action: string; displayName: string | null; email: string | null; ipAddress: string | null; createdAt: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    fetch("/api/admin/audit", { credentials: "include" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.message || "Không thể tải nhật ký quản trị.");
        return body.events as typeof events;
      })
      .then((items) => { if (active) setEvents(items); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Lỗi không xác định."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <section className="data-section"><div className="section-toolbar"><div><h2>Sự kiện hệ thống</h2><p>Nhật ký xác thực được ghi trong cơ sở dữ liệu GM riêng.</p></div><span className="readonly-tag">AUDIT · READ ONLY</span></div>
    {loading && <div className="empty-cell">Đang tải nhật ký...</div>}
    {!loading && error && <div className="admin-inline-error">{error}</div>}
    {!loading && !error && events.length === 0 && <div className="empty-cell">Chưa có sự kiện quản trị.</div>}
    {!loading && !error && events.length > 0 && <div className="audit-list">
      {events.map((event) => <div className="audit-row" key={event.id}><time>{new Date(event.createdAt).toLocaleString("vi-VN")}</time><code>{event.action}</code><strong>{event.displayName || "Tài khoản đã xóa"}</strong><span>{event.email || "—"} · IP {event.ipAddress || "không xác định"}</span><Status value="Đã ghi nhận" /></div>)}
    </div>}
  </section>;
}
