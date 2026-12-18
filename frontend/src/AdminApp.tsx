import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import "./admin.css";

type PageId = "overview" | "items" | "players" | "rewards" | "roulette" | "month" | "chariot" | "vip" | "servers" | "audit" | "admins";
type Row = Record<string, string | number>;
type LivePage = "players" | "roulette" | "vip" | "month" | "chariot";
type CtxdServerOption = { id: string; label: string; serverId: string | null };
type CtxdServerHealth = CtxdServerOption & { status: string };
type LivePayload = { source: "CTXD_READ_ONLY"; serverLabel: string; page: number; pageSize: number; total: number; items: Row[] };

const nav: { group: string; items: { id: PageId; label: string; icon: string }[] }[] = [
  { group: "TỔNG QUAN", items: [{ id: "overview", label: "Bảng điều khiển", icon: "◫" }] },
  { group: "DANH MỤC GAME", items: [
    { id: "items", label: "Tướng & vật phẩm", icon: "✧" },
  ] },
  { group: "QUẢN LÝ NGƯỜI CHƠI", items: [
    { id: "players", label: "Tài khoản & nhân vật", icon: "♙" },
    { id: "rewards", label: "Phát thưởng qua thư", icon: "✉" },
    { id: "vip", label: "Tra cứu VIP", icon: "✦" },
    { id: "month", label: "Thẻ tháng", icon: "▣" },
    { id: "roulette", label: "Vòng quay", icon: "◉" },
    { id: "chariot", label: "Chiến xa", icon: "⚑" },
  ] },
  { group: "VẬN HÀNH", items: [
    { id: "servers", label: "Máy chủ & cấu hình", icon: "▤" },
    { id: "audit", label: "Nhật ký quản trị", icon: "≡" },
  ] },
  { group: "HỆ THỐNG", items: [{ id: "admins", label: "Tài khoản GM", icon: "♙" }] },
];

const pageMeta: Record<PageId, { title: string; subtitle: string; eyebrow: string }> = {
  overview: { title: "Bảng điều khiển", subtitle: "Tổng quan vận hành hệ thống Tam Quốc Truyền Kỳ.", eyebrow: "TỔNG QUAN HỆ THỐNG" },
  items: { title: "Danh mục tướng & vật phẩm", subtitle: "Tra cứu mã phần thưởng gốc và đối chiếu ID.", eyebrow: "ORIGINAL GM ITEM CATALOG" },
  rewards: { title: "Phát thưởng qua thư", subtitle: "Gửi tướng, vật phẩm, vàng và kim cương cho nhân vật qua hộp thư GM.", eyebrow: "GM REWARD DELIVERY" },
  players: { title: "Tài khoản & nhân vật", subtitle: "Tra cứu người chơi và theo dõi trạng thái nhân vật.", eyebrow: "PLAYER MANAGEMENT" },
  roulette: { title: "Quản lý vòng quay", subtitle: "Theo dõi lượt quay hiện có và tổng lượt quay của nhân vật.", eyebrow: "DRAW MANAGEMENT" },
  month: { title: "Thẻ tháng", subtitle: "Theo dõi trạng thái thẻ 7 ngày và 30 ngày.", eyebrow: "MONTH CARD" },
  chariot: { title: "Quản lý chiến xa", subtitle: "Tra cứu chiến xa và các chỉ số tư chất.", eyebrow: "CHARIOT MANAGEMENT" },
  vip: { title: "Tra cứu VIP", subtitle: "Tra cứu cấp VIP hiện tại của nhân vật; thao tác thay đổi đang bị khóa.", eyebrow: "VIP MANAGEMENT" },
  servers: { title: "Máy chủ & cấu hình", subtitle: "Theo dõi trạng thái cụm máy chủ và cấu hình vận hành.", eyebrow: "SERVER OPERATIONS" },
  audit: { title: "Nhật ký quản trị", subtitle: "Theo dõi các thao tác quản trị và thay đổi dữ liệu.", eyebrow: "AUDIT TRAIL" },
  admins: { title: "Tài khoản GM", subtitle: "Quản lý danh tính và quyền truy cập của nhân sự quản trị.", eyebrow: "GM IDENTITY MANAGEMENT" },
};

const players: Row[] = [
  { id: "100001", name: "Long Hổ", server: "S1 · Hoa Linh", nation: "Ngụy", level: 86, status: "Đang hoạt động", power: "1.28M", vip: 8 },
  { id: "100002", name: "Thanh Vân", server: "S1 · Hoa Linh", nation: "Thục", level: 79, status: "Ngoại tuyến", power: "940K", vip: 6 },
  { id: "100003", name: "Vô Danh", server: "S2 · Khai Nguyên", nation: "Ngô", level: 92, status: "Đang hoạt động", power: "1.76M", vip: 10 },
  { id: "100004", name: "Bạch Mã", server: "S1 · Hoa Linh", nation: "Ngụy", level: 51, status: "Bị khóa", power: "320K", vip: 3 },
  { id: "100005", name: "Phượng Minh", server: "S3 · Xích Bích", nation: "Thục", level: 68, status: "Ngoại tuyến", power: "710K", vip: 5 },
  { id: "100006", name: "Tử Long", server: "S2 · Khai Nguyên", nation: "Ngô", level: 99, status: "Đang hoạt động", power: "2.14M", vip: 12 },
];

const data: Record<Exclude<PageId, "overview" | "items" | "players" | "rewards" | "servers" | "audit" | "admins">, Row[]> = {
  roulette: [
    { id: "100001", name: "Long Hổ", total: 126, available: 8, server: "S1 · Hoa Linh" },
    { id: "100002", name: "Thanh Vân", total: 82, available: 3, server: "S1 · Hoa Linh" },
    { id: "100003", name: "Vô Danh", total: 204, available: 16, server: "S2 · Khai Nguyên" },
    { id: "100005", name: "Phượng Minh", total: 47, available: 0, server: "S3 · Xích Bích" },
  ],
  month: [
    { id: "100001", name: "Long Hổ", server: "S1 · Hoa Linh", card: "30 ngày", activated: "2026-12-01", remainingDays: 14, state: "Còn hạn" },
    { id: "100002", name: "Thanh Vân", server: "S1 · Hoa Linh", card: "7 ngày", activated: "2026-11-20", remainingDays: 0, state: "Hết hạn" },
    { id: "100003", name: "Vô Danh", server: "S2 · Khai Nguyên", card: "30 ngày", activated: "2026-12-10", remainingDays: 22, state: "Còn hạn" },
  ],
  chariot: [
    { id: "CH-001", name: "Long Hổ", server: "S1 · Hoa Linh", stars: 5, level: 50, attack: 1180, defense: 1160, hp: 1200 },
    { id: "CH-002", name: "Thanh Vân", server: "S1 · Hoa Linh", stars: 4, level: 50, attack: 1200, defense: 1200, hp: 1190 },
    { id: "CH-003", name: "Vô Danh", server: "S2 · Khai Nguyên", stars: 6, level: 50, attack: 1170, defense: 1200, hp: 1200 },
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
  month: [{ key: "id", label: "PLAYER ID" }, { key: "name", label: "NHÂN VẬT" }, { key: "level", label: "CẤP" }, { key: "card", label: "LOẠI THẺ" }, { key: "activated", label: "NGÀY KÍCH HOẠT" }, { key: "remainingDays", label: "CÒN LẠI (NGÀY)" }, { key: "state", label: "TRẠNG THÁI" }],
  chariot: [{ key: "id", label: "BAG VID" }, { key: "name", label: "NHÂN VẬT" }, { key: "stars", label: "SAO" }, { key: "level", label: "CẤP CẢI TẠO" }, { key: "attack", label: "TƯ CHẤT CÔNG" }, { key: "defense", label: "TƯ CHẤT THỦ" }, { key: "hp", label: "TƯ CHẤT HP" }],
  vip: [{ key: "id", label: "PLAYER ID" }, { key: "name", label: "NHÂN VẬT" }, { key: "server", label: "MÁY CHỦ" }, { key: "level", label: "CẤP NHÂN VẬT" }, { key: "vip", label: "VIP LEVEL" }],
};

function Status({ value }: { value: string | number }) {
  const v = String(value);
  const kind = v.includes("hoạt động") || v.includes("mở") || v === "Còn hạn" || v === "Đã kết nối" || v === "Đạt" ? "good" : v === "Bị khóa" || v === "Đã khóa" || v === "Hết hạn" || v === "Mất kết nối" || v === "Thiếu cột" ? "bad" : "muted";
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
  const [pageRefreshKey, setPageRefreshKey] = useState(0);
  const [ctxdServers, setCtxdServers] = useState<CtxdServerOption[]>([]);
  const [selectedServer, setSelectedServer] = useState("");
  const pageSize = 5;
  const meta = pageMeta[page];
  const isLivePage = page === "players" || page === "roulette" || page === "vip" || page === "month" || page === "chariot";

  useEffect(() => {
    let active = true;
    fetch("/api/admin/server-catalog", { credentials: "include" })
      .then(async (response) => { const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.message || "Không thể tải danh sách máy chủ."); return body.servers as CtxdServerOption[]; })
      .then((servers) => {
        if (!active) return;
        setCtxdServers(servers);
        setSelectedServer((current) => current && servers.some((server) => server.id === current) ? current : servers[0]?.id ?? "");
      })
      .catch(() => { if (active) { setCtxdServers([]); setSelectedServer(""); } });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!isLivePage) { setLiveState("idle"); return; }
    const controller = new AbortController();
    const endpoint = page as LivePage;
    const params = new URLSearchParams({ page: String(pageNumber), limit: String(pageSize), q: query });
    if (selectedServer) params.set("server", selectedServer);
    setLiveState("loading");
    setLiveRows([]);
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
  }, [page, pageNumber, query, refreshKey, selectedServer]);

  const rows = useMemo(() => {
    if (page === "players") return liveState === "live" || liveState === "loading" ? liveRows : players;
    if (page === "roulette") return liveState === "live" || liveState === "loading" ? liveRows : data.roulette;
    if (page === "vip") return liveState === "live" || liveState === "loading" ? liveRows : data.vip;
    if (page === "month") return liveState === "live" || liveState === "loading" ? liveRows : data.month;
    if (page === "chariot") return liveState === "live" || liveState === "loading" ? liveRows : data.chariot;
    return [];
  }, [page, liveState, liveRows]);
  const filteredRows = useMemo(() => rows.filter((row) => {
    const text = Object.values(row).join(" ").toLowerCase();
    const serverOk = serverFilter === "Tất cả máy chủ" || String(row.server ?? "").includes(serverFilter);
    return text.includes(query.toLowerCase()) && serverOk;
  }), [rows, query, serverFilter]);
  // Live pages are paginated by the CTXD API; demo pages are paginated locally.
  const resultCount = liveState === "live" && isLivePage ? liveTotal : filteredRows.length;
  const safePageNumber = Math.min(pageNumber, Math.max(1, Math.ceil(resultCount / pageSize)));

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  }

  const pageCount = Math.max(1, Math.ceil(resultCount / pageSize));
  const visibleRows = liveState === "live" && isLivePage
    ? filteredRows
    : filteredRows.slice((safePageNumber - 1) * pageSize, safePageNumber * pageSize);
  const selectPage = (id: PageId) => { setPage(id); setQuery(""); setServerFilter("Tất cả máy chủ"); setPageNumber(1); setSelectedRow(null); };
  const exportRows = () => {
    if (!filteredRows.length) { notify("Không có dữ liệu để xuất."); return; }
    const headers = columns[page as keyof typeof columns];
    const csv = [headers.map((column) => column.label).join(","), ...filteredRows.map((row) => headers.map((column) => `"${String(row[column.key] ?? "").replace(/"/g, "\"\"")}"`).join(","))].join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url; const isLiveExport = liveState === "live" && isLivePage;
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
          {nav.map((group) => ({ ...group, items: group.items.filter((item) => (item.id !== "admins" || admin.role === "SUPER_ADMIN") && (item.id !== "audit" || admin.role !== "VIEWER") && (item.id !== "rewards" || admin.role === "SUPER_ADMIN" || admin.role === "ADMIN")) })).filter((group) => group.items.length > 0).map((group) => <div className="nav-group" key={group.group}>
            <div className="nav-caption">{group.group}</div>
            {group.items.map((item) => <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} onClick={() => selectPage(item.id)}><span className="nav-icon">{item.icon}</span><span>{item.label}</span>{page === item.id && <b />}</button>)}
          </div>)}
        </nav>
        <div className="sidebar-bottom"><div className="connection-mark"><i /> {liveState === "live" && isLivePage ? "CTXD READ ONLY" : "GM CONSOLE"}</div><small>CTXD WEB · ADMIN FOUNDATION</small></div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="breadcrumb">HỆ THỐNG <span>/</span> {meta.eyebrow}</div>
          <div className="topbar-right"><select className="server-selector" aria-label="Chọn máy chủ CTXD" value={selectedServer} disabled={ctxdServers.length === 0} onChange={(event) => { setSelectedServer(event.target.value); setServerFilter("Tất cả máy chủ"); setPageNumber(1); setSelectedRow(null); }}><option value="">Chưa cấu hình máy chủ</option>{ctxdServers.map((server) => <option key={server.id} value={server.id}>{server.label}{server.serverId ? ` · ${server.serverId}` : ""}</option>)}</select><span className="demo-label"><i /> {liveState === "live" && isLivePage ? "CTXD · READ ONLY" : "GM CONSOLE"}</span><div className="topbar-divider" /><button className="icon-button" onClick={() => notify("Chưa kết nối hệ thống thông báo.")} aria-label="Thông báo">♧</button><div className="topbar-user"><div className="mini-avatar">GM</div><span>{admin.email}</span><button className="logout-button" onClick={onLogout}>Đăng xuất</button></div></div>
        </header>

        <div className="admin-content">
          <div className="page-heading"><div><div className="eyebrow">{meta.eyebrow}</div><h1>{meta.title}</h1><p>{meta.subtitle}</p></div><div className="heading-actions"><span className="date-chip">◷ &nbsp; {new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" }).format(new Date())}</span><button className="outline-button" onClick={() => { setPageRefreshKey((key) => key + 1); if (isLivePage) setRefreshKey((key) => key + 1); }}>↻ &nbsp; Làm mới</button></div></div>
          {isLivePage && <div className="demo-warning"><span>ⓘ</span><div><strong>{liveState === "live" ? "Đã kết nối dữ liệu CTXD chỉ đọc" : liveState === "loading" ? "Đang tải dữ liệu CTXD" : liveState === "unavailable" ? "Không thể kết nối nguồn CTXD" : "Đang chờ nguồn dữ liệu"}</strong><p>{liveState === "live" ? `Nguồn: ${liveServerLabel}. Chỉ đọc dữ liệu; mọi thao tác thay đổi vẫn bị khóa.` : liveState === "loading" ? "Đang truy vấn máy chủ đã chọn. Chưa hiển thị dữ liệu mẫu trong lúc tải." : "Khi nguồn CTXD không khả dụng, giao diện chuyển sang dữ liệu minh họa và giữ nguyên trạng thái chỉ đọc."}</p></div><span className="warning-tag">{liveState === "live" ? "LIVE · READ ONLY" : liveState === "loading" ? "LOADING" : "DEMO"}</span></div>}
          {liveState === "unavailable" && isLivePage && <div className="live-error" role="status">{liveError} Đang hiển thị dữ liệu mẫu để giữ giao diện hoạt động.</div>}

          {page === "items" && <ItemCatalog key={pageRefreshKey} />}
          {page === "rewards" && (admin.role === "SUPER_ADMIN" || admin.role === "ADMIN") && <RewardMail key={pageRefreshKey} selectedServer={selectedServer} />}
          {page === "overview" && <Overview key={pageRefreshKey} onNavigate={selectPage} selectedServer={selectedServer} />}
          {page === "servers" && <Servers key={pageRefreshKey} onNotify={notify} selectedServer={selectedServer} />}
          {page === "audit" && <Audit key={pageRefreshKey} />}
          {page === "admins" && admin.role === "SUPER_ADMIN" && <AdminUsers key={pageRefreshKey} onNotify={notify} />}
          {(page === "players" || page === "roulette" || page === "month" || page === "chariot" || page === "vip") && <section className="data-section">
            <div className="section-toolbar"><div><h2>{page === "players" ? "Danh sách nhân vật" : meta.title}</h2><p>{liveState === "live" && isLivePage ? `${liveTotal.toLocaleString("vi-VN")} bản ghi · ${liveServerLabel} · nguồn CTXD chỉ đọc` : `${filteredRows.length} bản ghi mẫu phù hợp · chưa có dữ liệu CTXD`}</p></div><div className="toolbar-actions"><div className="search-box"><span>⌕</span><input value={query} onChange={(e) => { setQuery(e.target.value); setPageNumber(1); }} placeholder="Tìm theo tên hoặc ID..." /></div>{liveState !== "live" && <select value={serverFilter} onChange={(e) => { setServerFilter(e.target.value); setPageNumber(1); }}><option>Tất cả máy chủ</option><option>S1</option><option>S2</option><option>S3</option></select>}<button className="gold-button" onClick={exportRows}>⇩ <span>Xuất CSV</span></button></div></div>
            <div className="table-wrap"><table><thead><tr>{columns[page].map((col) => <th key={col.key}>{col.label}</th>)}<th>THAO TÁC</th></tr></thead><tbody>
              {visibleRows.map((row, index) => <tr key={String(row.id) + index}>{columns[page].map((col) => <td key={col.key}>{col.key === "status" || col.key === "state" ? <Status value={row[col.key]} /> : col.key === "vip" ? <span className="vip-value">✦ {row[col.key]}</span> : <span className={col.key === "id" ? "mono" : ""}>{row[col.key]}</span>}</td>)}<td><button className="row-action" onClick={() => { setSelectedRow(row); setSelectedRowIsLive(liveState === "live" && isLivePage); }}>Chi tiết ↗</button></td></tr>)}
              {filteredRows.length === 0 && <tr><td colSpan={columns[page].length + 1} className="empty-cell">{liveState === "loading" ? "Đang tải dữ liệu từ CTXD..." : "Không tìm thấy dữ liệu phù hợp."}</td></tr>}
            </tbody></table></div>
            <div className="table-footer"><span>Đang hiển thị {resultCount === 0 ? 0 : (safePageNumber - 1) * pageSize + 1}–{Math.min(safePageNumber * pageSize, resultCount)} / {resultCount} bản ghi · {liveState === "live" && isLivePage ? "CTXD READ ONLY" : "DEMO"}</span><div><button disabled={safePageNumber <= 1} onClick={() => setPageNumber((n) => Math.max(1, n - 1))}>‹</button><button className="current-page">{safePageNumber} / {pageCount}</button><button disabled={safePageNumber >= pageCount} onClick={() => setPageNumber((n) => Math.min(pageCount, n + 1))}>›</button></div></div>
          </section>}
          <footer className="admin-footer"><span>© 2026 TAM QUỐC TRUYỀN KỲ · HOA LINH</span><span>WEB GM FOUNDATION <b>v0.1.0</b></span></footer>
        </div>
      </main>
      {selectedRow && <div className="detail-backdrop" role="presentation" onClick={() => setSelectedRow(null)}><section className="detail-dialog" role="dialog" aria-modal="true" aria-label="Chi tiết bản ghi" onClick={(event) => event.stopPropagation()}><div className="panel-title"><div><span className="eyebrow">{selectedRowIsLive ? "CTXD READ ONLY" : "DEMO RECORD"}</span><h2>Chi tiết bản ghi</h2></div><button className="icon-button" onClick={() => setSelectedRow(null)} aria-label="Đóng">×</button></div><p className="detail-notice">{selectedRowIsLive ? "Bản ghi đọc trực tiếp từ database CTXD qua tài khoản chỉ đọc. Không thể chỉnh sửa tại đây." : "Đây là dữ liệu minh họa, không phải dữ liệu từ máy chủ CTXD."}</p><dl className="detail-grid">{Object.entries(selectedRow).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>)}</dl><button className="gold-button" onClick={() => setSelectedRow(null)}>Đóng</button></section></div>}
      {toast && <div className="admin-toast"><span>ⓘ</span>{toast}</div>}
    </div>
  );
}

type GmCatalogItem = { code: string; category: "hero" | "item" | "currency" | "resource" | "other"; id: number | null; name: string; displayName: string; translationStatus: "verified" | "review"; line: number };
type GmCatalogPayload = { source: "ORIGINAL_GM_ITEM_TXT"; sourcePath: string; page: number; pageSize: number; total: number; categoryCounts: Record<string, number>; ignoredSourceLines: number; items: GmCatalogItem[] };

function ItemCatalog() {
  const [items, setItems] = useState<GmCatalogItem[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [ignoredLines, setIgnoredLines] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const pageSize = 25;
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    const params = new URLSearchParams({ page: String(page), limit: String(pageSize), q: query });
    if (category !== "all") params.set("category", category);
    fetch("/api/admin/catalog/items?" + params.toString(), { credentials: "include", signal: controller.signal })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.message || "Không thể tải danh mục GM gốc.");
        if (body.source !== "ORIGINAL_GM_ITEM_TXT" || !Array.isArray(body.items)) throw new Error("Nguồn danh mục không hợp lệ.");
        return body as GmCatalogPayload;
      })
      .then((body) => { setItems(body.items); setTotal(body.total); setCounts(body.categoryCounts ?? {}); setIgnoredLines(body.ignoredSourceLines ?? 0); })
      .catch((reason: unknown) => { if (controller.signal.aborted) return; setItems([]); setTotal(0); setError(reason instanceof Error ? reason.message : "Không thể tải danh mục."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query, category, page, refreshKey]);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const labels: Record<string, string> = { hero: "Tướng", item: "Vật phẩm", currency: "Tài nguyên", resource: "Điểm hệ thống", other: "Khác" };
  return <section className="data-section">
    <div className="section-toolbar">
      <div><h2>Danh mục phần thưởng GM gốc</h2><p>{total.toLocaleString("vi-VN")} mục phù hợp · nguồn danh mục đóng gói cùng server</p></div>
      <div className="toolbar-actions">
        <div className="search-box"><span>⌕</span><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Tìm tên tiếng Việt, tên gốc, mã hoặc ID..." /></div>
        <select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }} aria-label="Lọc loại phần thưởng">
          <option value="all">Tất cả loại</option><option value="hero">Tướng</option><option value="item">Vật phẩm</option><option value="currency">Tài nguyên</option><option value="resource">Điểm hệ thống</option><option value="other">Khác</option>
        </select>
        <button className="outline-button" onClick={() => setRefreshKey((key) => key + 1)}>↻ Làm mới</button>
      </div>
    </div>
    <div className="catalog-summary">
      {(["hero", "item", "currency", "resource"] as const).map((key) => <div className="catalog-count" key={key}><span>{labels[key]}</span><strong>{(counts[key] ?? 0).toLocaleString("vi-VN")}</strong></div>)}
    </div>
    {error && <div className="admin-inline-error">{error}</div>}
    <div className="table-wrap"><table><thead><tr><th>LOẠI</th><th>MÃ GM GỐC</th><th>ID</th><th>TÊN TIẾNG VIỆT / TÊN GỐC</th><th>DÒNG NGUỒN</th></tr></thead><tbody>
      {items.map((item) => <tr key={item.line}><td><span className="catalog-kind">{labels[item.category] ?? item.category}</span></td><td><code>{item.code}</code></td><td className="mono">{item.id ?? "—"}</td><td className="catalog-name"><strong>{item.displayName}</strong>{item.displayName !== item.name && <small className="catalog-original">{item.name}</small>}{item.translationStatus === "review" && <small className="catalog-review">Cần đối chiếu thêm tài liệu</small>}</td><td className="mono">{item.line}</td></tr>)}
      {!loading && !error && items.length === 0 && <tr><td colSpan={5} className="empty-cell">Không tìm thấy mục nào trong danh mục gốc.</td></tr>}
      {loading && <tr><td colSpan={5} className="empty-cell">Đang tải danh mục...</td></tr>}
    </tbody></table></div>
    <div className="table-footer"><span>Trang {page} / {pageCount} · {total.toLocaleString("vi-VN")} mục · danh mục tĩnh, không phụ thuộc database người chơi</span><div><button disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>‹</button><button className="current-page">{page} / {pageCount}</button><button disabled={page >= pageCount || loading} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>›</button></div></div>
    <p className="source-note">Nguồn: package/qqsg/127.0.0.1/gm/item.txt. Tên tiếng Việt là lớp hiển thị; tên Trung Quốc, mã và ID gốc vẫn được giữ để đối chiếu. Các mục gắn nhãn cần đối chiếu thêm chưa được xem là bản dịch xác minh. {ignoredLines ? ignoredLines + " dòng sai định dạng semicolon của PHP GM gốc không được đưa vào danh sách." : ""} Danh mục này là allowlist phần thưởng của GM, không phải toàn bộ bảng cấu hình vật phẩm trong game. Chức năng gửi thư dùng allowlist này và đường ghi mail tương thích GM PHP gốc; xem mục Phát thưởng qua thư.</p>
  </section>;
}

type RewardPlayer = { id: number; name: string; level?: number; vip?: number; nation?: string; status?: string };
type RewardHistoryItem = { requestId: string; playerId: number; playerName: string | null; attachment: string; status: string; mailVid: number | null; createdAt: string; sentAt: string | null };
type RewardOption = { code: string; name: string; category: string };

function RewardMail({ selectedServer }: { selectedServer: string }) {
  const [catalog, setCatalog] = useState<GmCatalogItem[]>([]);
  const [catalogError, setCatalogError] = useState("");
  const [playerQuery, setPlayerQuery] = useState("");
  const [playersFound, setPlayersFound] = useState<RewardPlayer[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<RewardPlayer | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [itemCode, setItemCode] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [sendMessage, setSendMessage] = useState("");
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [history, setHistory] = useState<RewardHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [historyRefresh, setHistoryRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/catalog/items?page=1&limit=100&category=all", { credentials: "include", signal: controller.signal })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.message || "Không thể tải danh mục phần thưởng.");
        return body as GmCatalogPayload;
      })
      .then((body) => {
        const available = body.items.filter((item) => item.code === "diamond" || ["hero", "item", "resource"].includes(item.category));
        setCatalog(available);
        setItemCode((current) => current || available.find((item) => item.category === "hero")?.code || available[0]?.code || "gold");
      })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setCatalogError(reason instanceof Error ? reason.message : "Không thể tải danh mục."); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedServer) { setHistory([]); setHistoryError("Chưa chọn máy chủ CTXD."); return; }
    const controller = new AbortController();
    setHistoryLoading(true); setHistoryError("");
    const params = new URLSearchParams({ server: selectedServer, page: "1", limit: "20" });
    fetch("/api/admin/rewards/mail/history?" + params.toString(), { credentials: "include", signal: controller.signal })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.message || "Không thể tải lịch sử gửi.");
        return body as { deliveries?: RewardHistoryItem[] };
      })
      .then((body) => setHistory(Array.isArray(body.deliveries) ? body.deliveries : []))
      .catch((reason: unknown) => { if (!controller.signal.aborted) { setHistory([]); setHistoryError(reason instanceof Error ? reason.message : "Không thể tải lịch sử gửi."); } })
      .finally(() => { if (!controller.signal.aborted) setHistoryLoading(false); });
    return () => controller.abort();
  }, [selectedServer, historyRefresh]);

  const options: RewardOption[] = [
    { code: "gold", name: "Vàng", category: "currency" },
    ...catalog.map((item) => ({
      code: item.code,
      name: item.code === "diamond" ? "Kim cương" : item.displayName,
      category: item.category,
    })),
  ];
  const selectedOption = options.find((item) => item.code === itemCode);
  const count = Number(quantity);
  const attachmentPreview = itemCode === "gold" || itemCode === "diamond"
    ? itemCode + "," + quantity
    : itemCode + quantity;

  async function searchPlayer(event: FormEvent) {
    event.preventDefault();
    if (!selectedServer) { setSearchError("Hãy chọn máy chủ trước khi tra cứu."); return; }
    if (!playerQuery.trim()) { setSearchError("Nhập tên nhân vật hoặc Player ID."); return; }
    setSearching(true); setSearchError(""); setPlayersFound([]); setSelectedPlayer(null);
    try {
      const params = new URLSearchParams({ server: selectedServer, page: "1", limit: "10", q: playerQuery.trim() });
      const response = await fetch("/api/admin/players?" + params.toString(), { credentials: "include" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || "Không thể tra cứu người chơi.");
      if (body.source !== "CTXD_READ_ONLY" || !Array.isArray(body.items)) throw new Error("Nguồn dữ liệu người chơi không hợp lệ.");
      setPlayersFound(body.items as RewardPlayer[]);
      if (body.items.length === 0) setSearchError("Không tìm thấy nhân vật phù hợp trên máy chủ đã chọn.");
    } catch (reason) {
      setSearchError(reason instanceof Error ? reason.message : "Không thể tra cứu người chơi.");
    } finally { setSearching(false); }
  }

  async function submitReward(event: FormEvent) {
    event.preventDefault();
    setSendError(""); setSendMessage("");
    if (!selectedServer) { setSendError("Chưa chọn máy chủ."); return; }
    if (!selectedPlayer) { setSendError("Hãy tra cứu và chọn nhân vật nhận thưởng."); return; }
    if (!selectedOption) { setSendError("Hãy chọn phần thưởng."); return; }
    if (!Number.isInteger(count) || count < 1 || count > 9999) { setSendError("Số lượng phải từ 1 đến 9.999."); return; }
    const confirmed = window.confirm(
      "Xác nhận gửi thư GM?\n\nMáy chủ: " + selectedServer +
      "\nNhân vật: " + selectedPlayer.name + " (#" + selectedPlayer.id + ")" +
      "\nPhần thưởng: " + selectedOption.name + " × " + count +
      "\nBiểu thức: " + attachmentPreview
    );
    if (!confirmed) return;
    setSending(true);
    try {
      const response = await fetch("/api/admin/rewards/mail", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ server: selectedServer, playerId: selectedPlayer.id, itemCode, quantity: count, requestId }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || "Gửi thư thất bại.");
      setSendMessage(body.alreadySent
        ? "Yêu cầu này đã được gửi trước đó. Không tạo thư trùng."
        : "Đã ghi thư #" + body.mailVid + " cho " + body.playerName + " (" + body.attachment + ").");
      setRequestId(crypto.randomUUID());
      setHistoryRefresh((value) => value + 1);
    } catch (reason) {
      setSendError(reason instanceof Error ? reason.message : "Gửi thư thất bại. Có thể thử lại bằng cùng yêu cầu hiện tại.");
    } finally { setSending(false); }
  }

  return <section className="data-section reward-mail">
    <div className="section-toolbar">
      <div><h2>Gửi phần thưởng qua thư</h2><p>Máy chủ đang chọn: {selectedServer || "Chưa cấu hình"} · chỉ ADMIN và SUPER_ADMIN được gửi</p></div>
      <span className="readonly-tag">GM MAIL</span>
    </div>
    <div className="reward-warning">
      <strong>Cơ chế gửi thư tương thích GM PHP gốc</strong>
      <p>Thư được ghi vào hộp thư trong game, thời hạn 80 giờ. Chức năng này chưa phát thông báo Java theo thời gian thực; người chơi đang online có thể cần làm mới hộp thư hoặc đăng nhập lại. Cần cấu hình tài khoản MySQL ghi riêng, không dùng tài khoản chỉ đọc.</p>
    </div>
    <div className="reward-form-wrap">
      <div className="reward-card">
        <div className="reward-card-heading"><span>01</span><div><strong>Người nhận</strong><small>Tra cứu trực tiếp từ bảng player của máy chủ đã chọn</small></div></div>
        <form className="reward-search-form" onSubmit={searchPlayer}>
          <label className="reward-field"><span>Tên nhân vật hoặc ID người chơi</span><input value={playerQuery} onChange={(event) => setPlayerQuery(event.target.value)} placeholder="Nhập tên hoặc ID..." maxLength={80} /></label>
          <button className="outline-button" type="submit" disabled={searching || !selectedServer}>{searching ? "Đang tìm..." : "Tra cứu"}</button>
        </form>
        {searchError && <p className="reward-error">{searchError}</p>}
        {playersFound.length > 0 && <div className="reward-player-list">
          {playersFound.map((player) => <button type="button" key={player.id} className={selectedPlayer?.id === player.id ? "selected" : ""} onClick={() => setSelectedPlayer(player)}>
            <span><strong>{player.name}</strong><small>#{player.id} · Cấp {player.level ?? "—"} · VIP {player.vip ?? "—"}</small></span><b>{selectedPlayer?.id === player.id ? "Đã chọn" : "Chọn"}</b>
          </button>)}
        </div>}
        {selectedPlayer && <div className="reward-selected-player">Người nhận: <strong>{selectedPlayer.name}</strong> · Player ID {selectedPlayer.id}</div>}
      </div>
      <form className="reward-card" onSubmit={submitReward}>
        <div className="reward-card-heading"><span>02</span><div><strong>Phần thưởng</strong><small>Tên hiển thị tiếng Việt · mã gửi thưởng giữ nguyên theo danh mục GM gốc</small></div></div>
        <label className="reward-field"><span>Chọn tướng / vật phẩm / tài nguyên</span>
          <select value={itemCode} onChange={(event) => setItemCode(event.target.value)} disabled={catalog.length === 0}>
            <option value="">Chọn phần thưởng...</option>
            {options.map((item) => <option key={item.code} value={item.code}>{item.name} · {item.code}</option>)}
          </select>
        </label>
        <label className="reward-field"><span>Số lượng (1–9.999)</span><input type="number" min="1" max="9999" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
        <div className="reward-expression"><span>Mã đính kèm gốc (attachment)</span><code>{selectedOption && Number.isInteger(count) && count > 0 ? attachmentPreview : "—"}</code></div>
        {catalogError && <p className="reward-error">{catalogError}</p>}
        {sendError && <p className="reward-error">{sendError}</p>}
        {sendMessage && <p className="reward-success">{sendMessage}</p>}
        <button className="gold-button reward-submit" type="submit" disabled={sending || !selectedServer || !selectedPlayer || !selectedOption || !Number.isInteger(count) || count < 1 || count > 9999}>
          {sending ? "Đang gửi thư..." : "✉  Xác nhận gửi thư"}
        </button>
      </form>
    </div>
    <div className="reward-history">
      <div className="reward-history-heading"><div><h3>Lịch sử gửi gần đây</h3><p>20 yêu cầu gần nhất trên máy chủ đã chọn</p></div><button className="outline-button" onClick={() => setHistoryRefresh((value) => value + 1)}>↻ Làm mới</button></div>
      {historyError && <p className="reward-error">{historyError}</p>}
      <div className="table-wrap"><table><thead><tr><th>THỜI GIAN</th><th>NHÂN VẬT</th><th>PLAYER ID</th><th>PHẦN THƯỞNG</th><th>MAIL VID</th><th>TRẠNG THÁI</th></tr></thead><tbody>
        {history.map((entry) => <tr key={entry.requestId}><td>{new Date(entry.createdAt).toLocaleString("vi-VN")}</td><td>{entry.playerName ?? "—"}</td><td className="mono">{entry.playerId}</td><td><code>{entry.attachment}</code></td><td className="mono">{entry.mailVid ?? "—"}</td><td><Status value={entry.status === "SENT" ? "Đã gửi" : entry.status} /></td></tr>)}
        {historyLoading && <tr><td colSpan={6} className="empty-cell">Đang tải lịch sử...</td></tr>}
        {!historyLoading && !historyError && history.length === 0 && <tr><td colSpan={6} className="empty-cell">Chưa có lịch sử gửi trên máy chủ này.</td></tr>}
      </tbody></table></div>
    </div>
    <p className="source-note">Nguồn nghiệp vụ: package/qqsg/127.0.0.1/gm/playerquery.php và log/mail*.log trong QQSG-SERVER-RESEARCH. Mỗi lần gửi tạo một thư riêng; không tự động gửi thử hoặc tạo nhân vật mẫu.</p>
  </section>;
}

function Overview({ onNavigate, selectedServer }: { onNavigate: (id: PageId) => void; selectedServer: string }) {
  const [summary, setSummary] = useState<{ serverLabel: string; totalPlayers: number; lockedAccounts: number; vip5Plus: number } | null>(null);
  const [health, setHealth] = useState<{ gmDatabase: string; ctxdReadOnlyDatabase: string; ctxdServerLabel: string | null; ctxdServers?: CtxdServerHealth[] } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true; setError(""); setSummary(null);
    fetch(`/api/admin/overview?server=${encodeURIComponent(selectedServer)}`, { credentials: "include" })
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
  }, [selectedServer]);

  const selectedHealth = health?.ctxdServers?.find((server) => server.id === selectedServer);
  const connected = selectedHealth ? selectedHealth.status === "connected" : health?.ctxdReadOnlyDatabase === "connected";
  const dbState = connected ? "Kết nối" : selectedHealth?.status === "disconnected" || health?.ctxdReadOnlyDatabase === "disconnected" ? "Mất kết nối" : "Chưa cấu hình";
  return <>
    <div className="stats-grid">
      <Stat label="TỔNG NHÂN VẬT" value={summary ? summary.totalPlayers.toLocaleString("vi-VN") : "—"} delta={summary ? summary.serverLabel : "Chờ CTXD read-only"} icon="♙" tone="gold" />
      <Stat label="TÀI KHOẢN BỊ KHÓA" value={summary ? summary.lockedAccounts.toLocaleString("vi-VN") : "—"} delta="player.status = 1" icon="⊘" tone="red" />
      <Stat label="VIP LEVEL 5+" value={summary ? summary.vip5Plus.toLocaleString("vi-VN") : "—"} delta="player.vip_lv ≥ 5" icon="✦" tone="blue" />
      <Stat label="CTXD DATABASE" value={dbState} delta="Kết nối SQL · không phải JVM health" icon="◉" tone={connected ? "green" : "red"} />
    </div>
    <div className="overview-grid">
      <section className="panel server-overview"><div className="panel-title"><div><span className="eyebrow">DATA SOURCE</span><h2>Nguồn dữ liệu game</h2></div><button className="text-link" onClick={() => onNavigate("servers")}>Chi tiết →</button></div>
        <div className="server-row"><div className="server-code">DB</div><div className="server-name"><strong>{selectedHealth?.label || summary?.serverLabel || "Chưa cấu hình"}</strong><small>Database CTXD · tài khoản SELECT-only</small></div><Status value={connected ? "Đã kết nối" : dbState} /></div>
        <p className="source-note">Kết nối database không xác nhận tiến trình Java, trạng thái online hoặc tải CPU/RAM của máy chủ game.</p>
      </section>
      <section className="panel quick-actions"><div className="panel-title"><div><span className="eyebrow">QUICK ACCESS</span><h2>Truy cập nhanh</h2></div></div>
        {[["players","♙","Tra cứu người chơi","Dữ liệu player chỉ đọc"],["roulette","◉","Vòng quay","Tổng lượt và lượt còn lại"],["vip","✦","Tra cứu VIP","Tra cứu cấp VIP từ player"],["month","▣","Thẻ tháng","Theo dõi dữ liệu thẻ tháng CTXD"]].map(([id,icon,title,desc]) => <button className="quick-link" key={id} onClick={() => onNavigate(id as PageId)}><span className="quick-icon">{icon}</span><span><strong>{title}</strong><small>{desc}</small></span><b>→</b></button>)}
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
function Servers({ onNotify, selectedServer }: { onNotify: (message: string) => void; selectedServer: string }) {
  const [health, setHealth] = useState<{ ctxdReadOnlyDatabase: string; ctxdServerLabel: string | null; ctxdServers?: CtxdServerHealth[] } | null>(null);
  const [openTimeUnix, setOpenTimeUnix] = useState<number | null>(null);
  const [configError, setConfigError] = useState("");
  const [schemaCheck, setSchemaCheck] = useState<{ compatible: boolean; tables: Array<{ name: string; requiredColumns: string[]; missingColumns: string[]; typeMismatches: string[]; missingKeys: string[]; issues: string[]; status: string }>; missing: string[]; checkedAt: string; databaseClock: { sessionTimeZone: string; globalTimeZone: string; databaseNow: string; utcNow: string } | null } | null>(null);
  const [schemaLoading, setSchemaLoading] = useState(false);
  const [schemaError, setSchemaError] = useState("");
  const [schemaRefreshKey, setSchemaRefreshKey] = useState(0);
  useEffect(() => {
    let active = true; setConfigError(""); setOpenTimeUnix(null); setSchemaCheck(null); setSchemaError(""); setSchemaLoading(true);
    fetch("/api/admin/health", { credentials: "include" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.message || "Không đọc được trạng thái database.");
        return body;
      })
      .then((status) => { if (active) setHealth(status); })
      .catch(() => { if (active) setHealth({ ctxdReadOnlyDatabase: "disconnected", ctxdServerLabel: null }); });
    if (selectedServer) {
      fetch(`/api/admin/server-config?server=${encodeURIComponent(selectedServer)}`, { credentials: "include" })
        .then(async (response) => {
          const body = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(body.message || "Không đọc được cấu hình ngày mở server.");
          return body;
        })
        .then((config) => { if (active) setOpenTimeUnix(typeof config.openTimeUnix === "number" ? config.openTimeUnix : null); })
        .catch((reason: unknown) => { if (active) setConfigError(reason instanceof Error ? reason.message : "Không thể đọc cấu hình server."); });
      fetch(`/api/admin/schema-check?server=${encodeURIComponent(selectedServer)}`, { credentials: "include" })
        .then(async (response) => { const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.message || "Không thể kiểm tra schema CTXD."); return body; })
        .then((result) => { if (active) setSchemaCheck(result); })
        .catch((reason: unknown) => { if (active) setSchemaError(reason instanceof Error ? reason.message : "Không thể kiểm tra schema."); })
        .finally(() => { if (active) setSchemaLoading(false); });
    } else {
      setSchemaLoading(false);
    }
    return () => { active = false; };
  }, [selectedServer, schemaRefreshKey]);
  const selectedHealth = health?.ctxdServers?.find((server) => server.id === selectedServer);
  const state = selectedHealth?.status === "connected" ? "Đã kết nối" : selectedHealth?.status === "disconnected" ? "Mất kết nối" : health?.ctxdReadOnlyDatabase === "connected" ? "Đã kết nối" : health?.ctxdReadOnlyDatabase === "disconnected" ? "Mất kết nối" : "Chưa cấu hình";
  return <section className="data-section"><div className="section-toolbar"><div><h2>Nguồn dữ liệu máy chủ</h2><p>Kiểm tra kết nối và đối chiếu cấu trúc database; chưa điều khiển hoặc giám sát tiến trình Java.</p></div><div className="toolbar-actions"><button className="outline-button" onClick={() => setSchemaRefreshKey((key) => key + 1)}>↻ Kiểm tra lại</button><span className="readonly-tag">READ ONLY</span></div></div>
    <div className="server-cards">{(health?.ctxdServers ?? []).map((server) => <article className="server-card" key={server.id}><div className="server-card-head"><span className="server-code">{server.id.toUpperCase()}</span><Status value={server.status === "connected" ? "Đã kết nối" : "Mất kết nối"} /></div><h3>{server.label}</h3><p>Server ID: {server.serverId ?? "Chưa khai báo"} · MySQL SELECT-only</p><div className="server-online"><strong>{server.status === "connected" ? "OK" : "—"}</strong><span>Database connection</span></div>{server.id === selectedServer && <p className="source-note">Ngày mở server (server_config.time): <strong>{openTimeUnix ? new Date(openTimeUnix * 1000).toLocaleDateString("vi-VN") : "Chưa có dữ liệu"}</strong></p>}</article>)}{(!health?.ctxdServers || health.ctxdServers.length === 0) && <article className="server-card"><h3>Chưa cấu hình database CTXD</h3><p>Thêm server vào backend environment để bật tra cứu chỉ đọc.</p></article>}</div><div className="schema-check-panel"><div className="schema-check-head"><strong>Đối chiếu schema CTXD</strong><Status value={schemaLoading ? "Đang kiểm tra" : schemaCheck ? schemaCheck.compatible ? "Đạt" : "Không tương thích" : "Chưa kiểm tra"} /></div>{schemaError && <p className="source-note">{schemaError}</p>}{schemaCheck && <><div className="schema-table-grid">{schemaCheck.tables.map((table) => <div key={table.name}><strong>{table.name}</strong><Status value={table.status === "ok" ? "Đạt" : table.status === "missing" ? "Thiếu cột" : "Sai cấu trúc"} /><small>{table.issues.length ? table.issues.join("; ") : `Đủ ${table.requiredColumns.length} cột, kiểu dữ liệu và khóa bắt buộc`}</small></div>)}</div><p className="source-note">Kiểm tra lúc {new Date(schemaCheck.checkedAt).toLocaleString("vi-VN")} · đối chiếu cột, kiểu dữ liệu và khóa với snapshot package s1.sql. {schemaCheck.databaseClock && `DB NOW ${schemaCheck.databaseClock.databaseNow} (${schemaCheck.databaseClock.sessionTimeZone}) · UTC ${schemaCheck.databaseClock.utcNow}`}.</p></>}</div>{configError && <p className="source-note">{configError}</p>}<p className="source-note">Không có thông tin xác thực về JVM health, game port, online count, CPU/RAM hoặc trạng thái bảo trì. Máy chủ được chọn: {selectedHealth?.label ?? "chưa chọn"}.</p><button className="row-action" onClick={() => onNotify("Trạng thái database được kiểm tra khi mở trang; chưa có quyền điều khiển tiến trình game.")}>Giới hạn tích hợp →</button>
  </section>;
}

type ManagedAdmin = { id: string; email: string; displayName: string; role: string; status: "ACTIVE" | "DISABLED"; createdAt: string; updatedAt: string };
function AdminUsers({ onNotify }: { onNotify: (message: string) => void }) {
  const [admins, setAdmins] = useState<ManagedAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("OPERATOR");
  const [roleDrafts, setRoleDrafts] = useState<Record<string, string>>({});
  const [resetTarget, setResetTarget] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true; setLoading(true); setError("");
    fetch("/api/admin/admins", { credentials: "include" })
      .then(async (response) => { const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.message || "Không thể tải tài khoản GM."); return body.admins as ManagedAdmin[]; })
      .then((items) => { if (active) setAdmins(items); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Không thể tải tài khoản GM."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshKey]);
  const createAdmin = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/admins", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, displayName, password, role }) });
      const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.message || "Không thể tạo tài khoản GM.");
      setEmail(""); setDisplayName(""); setPassword(""); setRole("OPERATOR"); setRefreshKey((key) => key + 1); onNotify("Đã tạo tài khoản GM.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Không thể tạo tài khoản GM."); }
    finally { setBusy(false); }
  };
  const updateRole = async (id: string) => {
    const nextRole = roleDrafts[id]; if (!nextRole) return; setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/admins/${id}/role`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: nextRole }) });
      const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.message || "Không thể cập nhật vai trò.");
      setRefreshKey((key) => key + 1); onNotify("Đã cập nhật vai trò GM.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Không thể cập nhật vai trò."); }
    finally { setBusy(false); }
  };
  const toggleStatus = async (target: ManagedAdmin) => {
    const status = target.status === "ACTIVE" ? "DISABLED" : "ACTIVE";
    if (!window.confirm(`Xác nhận ${status === "DISABLED" ? "khóa" : "mở khóa"} tài khoản ${target.email}?`)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/admins/${target.id}/status`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.message || "Không thể cập nhật trạng thái.");
      setRefreshKey((key) => key + 1); onNotify("Đã cập nhật trạng thái tài khoản.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Không thể cập nhật trạng thái."); }
    finally { setBusy(false); }
  };
  const resetAdminPassword = async (event: FormEvent) => {
    event.preventDefault(); if (!resetTarget) return; setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/admins/${resetTarget}/reset-password`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: resetPassword }) });
      const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.message || "Không thể đặt lại mật khẩu.");
      setResetTarget(""); setResetPassword(""); onNotify("Đã đặt lại mật khẩu và thu hồi các phiên GM cũ.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Không thể đặt lại mật khẩu."); }
    finally { setBusy(false); }
  };
  return <section className="data-section admin-management">
    <div className="section-toolbar"><div><h2>Danh sách tài khoản GM</h2><p>Danh tính GM lưu trong database riêng; không liên quan tài khoản người chơi CTXD.</p></div><button className="outline-button" onClick={() => setRefreshKey((key) => key + 1)}>↻ Làm mới</button></div>
    <form className="admin-management-form" onSubmit={createAdmin}>
      <label>Email<input type="email" required maxLength={190} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="gm@example.com" /></label>
      <label>Tên hiển thị<input required minLength={2} maxLength={100} value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Tên nhân sự" /></label>
      <label>Mật khẩu ban đầu<input type="password" required minLength={12} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Tối thiểu 12 ký tự" /></label>
      <label>Vai trò<select value={role} onChange={(event) => setRole(event.target.value)}><option value="ADMIN">ADMIN</option><option value="OPERATOR">OPERATOR</option><option value="VIEWER">VIEWER</option></select></label>
      <button className="gold-button" type="submit" disabled={busy}>Tạo tài khoản</button>
    </form>
    {error && <div className="admin-inline-error">{error}</div>}
    {loading && <div className="empty-cell">Đang tải danh sách GM...</div>}
    {!loading && !error && admins.length === 0 && <div className="empty-cell">Chưa có tài khoản GM.</div>}
    {!loading && admins.length > 0 && <div className="table-wrap"><table><thead><tr><th>EMAIL</th><th>TÊN HIỂN THỊ</th><th>VAI TRÒ</th><th>TRẠNG THÁI</th><th>KHỞI TẠO</th><th>THAO TÁC</th></tr></thead><tbody>
      {admins.map((item) => <tr key={item.id}><td>{item.email}</td><td>{item.displayName}</td><td>{item.role === "SUPER_ADMIN" ? <strong>SUPER_ADMIN</strong> : <div className="admin-row-actions"><select value={roleDrafts[item.id] ?? item.role} onChange={(event) => setRoleDrafts((current) => ({ ...current, [item.id]: event.target.value }))}><option value="ADMIN">ADMIN</option><option value="OPERATOR">OPERATOR</option><option value="VIEWER">VIEWER</option></select><button className="row-action" disabled={busy || (roleDrafts[item.id] ?? item.role) === item.role} onClick={() => updateRole(item.id)}>Lưu vai trò</button></div>}</td><td><Status value={item.status === "ACTIVE" ? "Đang hoạt động" : "Đã khóa"} /></td><td>{new Date(item.createdAt).toLocaleDateString("vi-VN")}</td><td><div className="admin-row-actions">{item.role !== "SUPER_ADMIN" && <button className="row-action" disabled={busy} onClick={() => toggleStatus(item)}>{item.status === "ACTIVE" ? "Khóa" : "Mở khóa"}</button>}{item.role !== "SUPER_ADMIN" && <button className="row-action" disabled={busy} onClick={() => { setResetTarget(item.id); setResetPassword(""); }}>Đặt lại mật khẩu</button>}</div></td></tr>)}
    </tbody></table></div>}
    {resetTarget && <form className="admin-reset-form" onSubmit={resetAdminPassword}><strong>Đặt lại mật khẩu</strong><input type="password" required minLength={12} maxLength={128} value={resetPassword} onChange={(event) => setResetPassword(event.target.value)} placeholder="Mật khẩu mới, tối thiểu 12 ký tự" /><button className="gold-button" type="submit" disabled={busy}>Xác nhận</button><button className="row-action" type="button" onClick={() => setResetTarget("")}>Hủy</button></form>}
    <p className="source-note">SUPER_ADMIN chỉ được tạo ban đầu bằng lệnh bootstrap. Không thể tự khóa, tự đổi vai trò hoặc đặt lại mật khẩu của phiên đang đăng nhập. Đặt lại mật khẩu sẽ thu hồi toàn bộ session của tài khoản đích.</p>
  </section>;
}

function Audit() {
  const [events, setEvents] = useState<Array<{ id: string; action: string; displayName: string | null; email: string | null; ipAddress: string | null; createdAt: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const pageSize = 20;
  useEffect(() => {
    let active = true; setLoading(true); setError("");
    const params = new URLSearchParams({ page: String(page), limit: String(pageSize), q: query });
    fetch(`/api/admin/audit?${params.toString()}`, { credentials: "include" })
      .then(async (response) => { const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.message || "Không thể tải nhật ký quản trị."); return body; })
      .then((body) => { if (active) { setEvents(body.events ?? []); setTotal(Number(body.total) || 0); } })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Lỗi không xác định."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, query, refreshKey]);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return <section className="data-section"><div className="section-toolbar"><div><h2>Sự kiện quản trị</h2><p>{total.toLocaleString("vi-VN")} sự kiện · lưu trong database GM riêng</p></div><div className="toolbar-actions"><div className="search-box"><span>⌕</span><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Tìm hành động, email, IP..." /></div><button className="outline-button" onClick={() => setRefreshKey((key) => key + 1)}>↻ Làm mới</button></div></div>
    <div className="audit-list">
      {loading && <div className="empty-cell">Đang tải nhật ký...</div>}
      {!loading && error && <div className="admin-inline-error">{error}</div>}
      {!loading && !error && events.length === 0 && <div className="empty-cell">Không tìm thấy sự kiện phù hợp.</div>}
      {!loading && !error && events.map((event) => <div className="audit-row" key={event.id}><time>{new Date(event.createdAt).toLocaleString("vi-VN")}</time><code>{event.action}</code><strong>{event.displayName || "Tài khoản đã xóa"}</strong><span>{event.email || "—"} · IP {event.ipAddress || "không xác định"}</span><Status value="Đã ghi nhận" /></div>)}
    </div>
    <div className="table-footer"><span>Trang {page} / {pageCount} · {total.toLocaleString("vi-VN")} sự kiện</span><div><button disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>‹</button><button className="current-page">{page} / {pageCount}</button><button disabled={page >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>›</button></div></div>
  </section>;
}

