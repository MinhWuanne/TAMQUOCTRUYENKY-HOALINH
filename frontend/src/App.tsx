import { useEffect, useState } from "react";
import type { ApiHealth, NationCode } from "@tamquoc/shared";

type Step = "account" | "server" | "nation" | "character" | "complete";
type Nation = { code: NationCode; name: string; title: string; motto: string; description: string; emblem: string; tone: string };
type GameServer = { id: string; code: string; name: string; status: "OPEN" | "MAINTENANCE" | "CLOSED" };
type CharacterProfile = { id: string; serverId: string; displayName: string; nation: NationCode };
type CharacterDetail = CharacterProfile & { serverCode: string; serverName: string; level: number; experience: number; createdAt: string; inventory: { code: string; name: string; quantity: number }[] };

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
    if (!/^[\\p{L}\\p{N}_ ]{3,16}$/u.test(renameName.trim())) {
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

  async function resetDemo() {
    try { await apiRequest("/api/auth/logout", { method: "POST" }); } catch { /* local sign-out still proceeds */ }
    setStep("account"); setNation(null); setCharacterName(""); setEmail(""); setPassword(""); setAccountEmail(""); setProfile(null); setRenameName(""); setError("");
  }

  return (
    <main className="game-shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <header className="site-header">
        <a className="wordmark" href="#" onClick={(event) => { event.preventDefault(); resetDemo(); }}>
          <span className="wordmark-seal">華</span><span><strong>HOA LINH</strong><small>TAM QUỐC TRUYỀN KỲ</small></span>
        </a>
        <div className="header-right"><span className="realm-label">THIÊN HẠ · VẠN THẾ</span><span className="api-indicator"><i />{apiStatus}</span></div>
      </header>

      <section className="intro">
        <p className="kicker">THIÊN HẠ PHÂN TRANH · ANH HÙNG XUẤT THẾ</p>
        <h1>Viết nên <em>đại nghiệp</em><br />giữa thời loạn thế</h1>
        <p className="intro-copy">Một lựa chọn hôm nay, một cơ nghiệp lưu danh hậu thế.</p>
      </section>

      <section className="onboarding-panel">
        <div className="panel-heading">
          <div><span className="section-kicker">KHỞI TẠO HÀNH TRÌNH</span><h2>{step === "complete" ? "Mệnh danh đã định" : "Bước vào thiên hạ"}</h2></div>
          <span className="step-count">{step === "complete" ? "HOÀN TẤT" : `0${stepIndex + 1} / 04`}</span>
        </div>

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



        {step === "complete" && <div className="step-content complete-state">
          <div className={`complete-seal ${selectedNation?.tone ?? ""}`}>{selectedNation?.emblem}</div>
          <span className="section-kicker">HỒ SƠ MINH CHỦ</span><h3>{profile?.displayName ?? characterName ?? "Minh Chủ"}</h3><p className="complete-subtitle">Đã gia nhập <strong>{selectedNation?.name ?? "—"}</strong> · {selectedNation?.title ?? "Quốc gia đã chọn"}</p>
          <div className="summary-list">
            <div><span>Máy chủ</span><strong>{profile?.serverName ?? serverName}</strong></div>
            <div><span>Cấp độ</span><strong>{profile?.level ?? 1}</strong></div>
            <div><span>Kinh nghiệm</span><strong>{profile?.experience ?? 0} EXP</strong></div>
            <div><span>Quốc gia</span><strong>{selectedNation?.name ?? "—"}</strong></div>
            <div><span>Ngày tạo</span><strong>{profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString("vi-VN") : "Vừa khởi tạo"}</strong></div>
            <div><span>Lệnh Đổi Tên</span><strong>{profile?.inventory.find((item) => item.code === "RENAME_SCROLL")?.quantity ?? 0}</strong></div>
          </div>
          <div className="rename-panel">
            <span className="section-kicker">ĐỔI DANH XƯNG</span>
            <p className="complete-note">Đổi tên tiêu hao 1 Lệnh Đổi Tên. Vật phẩm sẽ được cấp qua các hoạt động trong game ở những giai đoạn sau.</p>
            <input value={renameName} onChange={(event) => setRenameName(event.target.value)} maxLength={16} placeholder="Nhập tên nhân vật mới" />
            <button className="primary-button" disabled={busy || (profile?.inventory.find((item) => item.code === "RENAME_SCROLL")?.quantity ?? 0) < 1} onClick={renameCharacter}>{busy ? "ĐANG XỬ LÝ..." : "ĐỔI TÊN · 1 LỆNH ĐỔI TÊN"} <span>↗</span></button>
            {error && <p className="inline-error">{error}</p>}
          </div>
          <p className="complete-note">Quốc gia đã được khóa và không thể thay đổi. Mỗi tài khoản chỉ có một nhân vật trên mỗi server; người chơi vẫn có thể tạo nhân vật độc lập ở server khác.</p>
          <button className="primary-button" onClick={resetDemo}>ĐĂNG XUẤT <span>↻</span></button>
        </div>}
      </section>
      <footer className="site-footer"><span>HOA LINH · 三國傳奇</span><span>THIÊN HẠ CHƯA ĐỊNH · ANH HÙNG HỘI TỤ</span></footer>
    </main>
  );
}
