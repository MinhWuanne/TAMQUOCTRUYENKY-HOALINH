import { useEffect, useState } from "react";
import type { ApiHealth, NationCode } from "@tamquoc/shared";

type Step = "account" | "server" | "nation" | "character" | "complete";
type Nation = { code: NationCode; name: string; title: string; motto: string; description: string; emblem: string; tone: string };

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
  const [characterName, setCharacterName] = useState("");
  const [nation, setNation] = useState<NationCode | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/health")
      .then((response) => response.json() as Promise<ApiHealth>)
      .then((data) => setApiStatus(data.status === "ok" ? "Hệ thống API trực tuyến" : "API chưa sẵn sàng"))
      .catch(() => setApiStatus("Chế độ xem giao diện · API chưa kết nối"));
  }, []);

  const selectedNation = nations.find((item) => item.code === nation);
  const stepIndex = steps.findIndex((item) => item.id === step);

  function continueAccount() {
    setError("");
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email)) return setError("Vui lòng nhập địa chỉ email hợp lệ.");
    if (password.length < 8) return setError("Mật khẩu cần tối thiểu 8 ký tự trong bản thiết kế này.");
    setStep("server");
  }

  function continueCharacter() {
    setError("");
    if (!/^[\p{L}\p{N}_ ]{3,16}$/u.test(characterName.trim())) return setError("Tên nhân vật dài 3–16 ký tự, chỉ gồm chữ, số, khoảng trắng hoặc dấu gạch dưới.");
    setConfirmed(true);
    setStep("complete");
  }

  function confirmNation() {
    if (!nation) return setError("Hãy chọn một quốc gia trước khi tiếp tục.");
    setStep("character");
    setError("");
  }

  function resetDemo() {
    setStep("account"); setNation(null); setConfirmed(false); setCharacterName(""); setEmail(""); setPassword(""); setError("");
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
            <p className="field-hint">Bản nghiệm thu giao diện: thông tin chưa được gửi hoặc lưu trữ.</p>
            {error && <p className="inline-error">{error}</p>}
            <button className="primary-button" onClick={continueAccount}>{accountMode === "register" ? "TẠO TÀI KHOẢN & TIẾP TỤC" : "ĐĂNG NHẬP & TIẾP TỤC"} <span>↗</span></button>
          </div>
        </div>}

        {step === "server" && <div className="step-content">
          <p className="content-lead">Mỗi máy chủ là một thế giới riêng. Mỗi tài khoản chỉ có một nhân vật trên một server, nhưng có thể tạo nhân vật độc lập ở các server khác.</p>
          <div className="server-card selected-server" role="button" tabIndex={0} onClick={() => setServer("hoa-linh-01")} onKeyDown={(event) => event.key === "Enter" && setServer("hoa-linh-01")}>
            <div className="server-icon">01</div><div className="server-info"><span className="server-tag">MÁY CHỦ KHAI MỞ</span><h3>Hoa Linh · Khởi Nguyên</h3><p>Thế giới đầu tiên · Dành cho tân minh chủ</p></div><div className="server-state"><i />Đang mở</div><span className="radio-mark">{server === "hoa-linh-01" ? "✓" : ""}</span>
          </div>
          <div className="server-note"><span>ⓘ</span><p>Hiện tại đang mở một máy chủ thử nghiệm. Các máy chủ mới sẽ xuất hiện tại đây khi hệ thống mở rộng.</p></div>
          <div className="action-row"><button className="text-button" onClick={() => setStep("account")}>← Quay lại</button><button className="primary-button compact" onClick={() => setStep("character")}>CHỌN MÁY CHỦ <span>↗</span></button></div>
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
            <span className="section-kicker">MÁY CHỦ · HOA LINH · QUỐC GIA ĐÃ CHỌN: {selectedNation?.name ?? "—"}</span><h3>Đặt danh xưng</h3><p className="content-lead">Tên này sẽ xuất hiện trong bảng xếp hạng, chiến trường và các hoạt động quốc gia. Mỗi tài khoản chỉ có một nhân vật trên server này.</p>
            <label>Tên nhân vật<input value={characterName} onChange={(event) => setCharacterName(event.target.value)} maxLength={16} placeholder="Nhập danh xưng của bạn" /></label>
            <div className="name-counter">{characterName.length}/16 ký tự · Tối thiểu 3 ký tự</div>
            {error && <p className="inline-error">{error}</p>}
            <div className="action-row"><button className="text-button" onClick={() => setStep("nation")}>← Quay lại</button><button className="primary-button compact" onClick={continueCharacter}>TẠO NHÂN VẬT <span>↗</span></button></div>
          </div>
        </div>}

        {step === "character" && <div className="step-content character-layout">
          <div className="portrait-preview"><div className="portrait-ring"><span>將</span></div><small>CHÂN DUNG MINH CHỦ</small><p>Hình đại diện có thể thay đổi trong trò chơi.</p></div>
          <div className="form-area character-form">
            <span className="section-kicker">MÁY CHỦ · HOA LINH · QUỐC GIA ĐÃ CHỌN: {selectedNation?.name ?? "—"}</span><h3>Đặt danh xưng</h3><p className="content-lead">Tên này sẽ xuất hiện trong bảng xếp hạng, chiến trường và các hoạt động quốc gia. Mỗi tài khoản chỉ có một nhân vật trên server này.</p>
            <label>Tên nhân vật<input value={characterName} onChange={(event) => setCharacterName(event.target.value)} maxLength={16} placeholder="Nhập danh xưng của bạn" /></label>
            <div className="name-counter">{characterName.length}/16 ký tự · Tối thiểu 3 ký tự</div>
            {error && <p className="inline-error">{error}</p>}
            <div className="action-row"><button className="text-button" onClick={() => setStep("nation")}>← Quay lại</button><button className="primary-button compact" onClick={continueCharacter}>TẠO NHÂN VẬT <span>↗</span></button></div>
          </div>
        </div>}

        {step === "complete" && <div className="step-content complete-state">
          <div className={`complete-seal ${selectedNation?.tone ?? ""}`}>{selectedNation?.emblem}</div>
          <span className="section-kicker">CHIẾU LỆNH ĐÃ BAN</span><h3>{characterName || "Minh Chủ"}</h3><p className="complete-subtitle">Đã gia nhập <strong>{selectedNation?.name}</strong> · {selectedNation?.title}</p>
          <div className="summary-list"><div><span>Máy chủ</span><strong>Hoa Linh · Khởi Nguyên</strong></div><div><span>Nhân vật</span><strong>{characterName}</strong></div><div><span>Quốc gia</span><strong>{selectedNation?.name}</strong></div><div><span>Trạng thái</span><strong className="locked-state">Quốc gia đã khóa</strong></div></div>
          <p className="complete-note">Quốc gia đã được khóa cho nhân vật này. Mỗi tài khoản chỉ có một nhân vật trên mỗi server; người chơi vẫn có thể tạo nhân vật độc lập ở server khác. Đổi tên sẽ yêu cầu vật phẩm đổi tên. Cơ chế hỗ trợ phe yếu sẽ được thiết kế ở hệ thống quốc gia.</p>
          <button className="primary-button" onClick={resetDemo}>TRẢI NGHIỆM LẠI LUỒNG THIẾT KẾ <span>↻</span></button>
        </div>}
      </section>
      <footer className="site-footer"><span>HOA LINH · 三國傳奇</span><span>THIÊN HẠ CHƯA ĐỊNH · ANH HÙNG HỘI TỤ</span></footer>
    </main>
  );
}
