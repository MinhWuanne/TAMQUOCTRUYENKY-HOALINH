import { FormEvent, useEffect, useState } from "react";
import AdminApp from "./AdminApp";
import "./admin-auth.css";

type Admin = { id: string; email: string; displayName: string; role: string };
type Session = { admin: Admin; permissions: string[] };

async function readJson(response: Response): Promise<any> {
  return response.json().catch(() => ({}));
}

export default function AdminAuthGate() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refreshSession = async () => {
    const response = await fetch("/api/admin/auth/me", { credentials: "include" });
    if (!response.ok) return null;
    return await readJson(response) as Session;
  };

  useEffect(() => {
    let active = true;
    refreshSession()
      .then((value) => { if (active) setSession(value); })
      .catch(() => { if (active) setError("Không thể kết nối Admin API. Hãy kiểm tra backend."); })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, []);

  const login = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = await readJson(response);
      if (!response.ok) {
        if (body.error === "GM_DATABASE_NOT_CONFIGURED") throw new Error("Chưa cấu hình cơ sở dữ liệu GM riêng. Xem docs/GM-BACKEND-FOUNDATION.md.");
        throw new Error(body.message || "Đăng nhập không thành công.");
      }
      const current = await refreshSession();
      if (!current) throw new Error("Đăng nhập đã gửi nhưng không xác minh được phiên GM.");
      setSession(current);
      setPassword("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể đăng nhập.");
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST", credentials: "include" });
    } finally {
      setSession(null);
      setPassword("");
      setBusy(false);
    }
  };

  if (checking) return <main className="gm-auth-screen"><div className="gm-auth-card"><div className="gm-auth-seal">魏</div><h1>TAM QUỐC · GM</h1><p>Đang xác minh phiên quản trị...</p></div></main>;
  if (session) return <AdminApp admin={session.admin} onLogout={logout} />;

  return <main className="gm-auth-screen">
    <form className="gm-auth-card" onSubmit={login}>
      <div className="gm-auth-seal">魏</div>
      <div className="gm-auth-eyebrow">HOA LINH · ADMIN CONSOLE</div>
      <h1>Đăng nhập quản trị</h1>
      <p className="gm-auth-description">Sử dụng tài khoản GM được cấp. Tài khoản người chơi không thể đăng nhập tại đây.</p>
      <label htmlFor="gm-email">Email quản trị</label>
      <input id="gm-email" type="email" autoComplete="username" required maxLength={190} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@example.com" />
      <label htmlFor="gm-password">Mật khẩu</label>
      <input id="gm-password" type="password" autoComplete="current-password" required maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Nhập mật khẩu GM" />
      {error && <div className="gm-auth-error" role="alert">{error}</div>}
      <button type="submit" disabled={busy}>{busy ? "ĐANG XÁC THỰC..." : "ĐĂNG NHẬP"}</button>
      <div className="gm-auth-footnote"><span /> Phiên bảo mật · HttpOnly Cookie · RBAC</div>
    </form>
  </main>;
}
