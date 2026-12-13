import { useEffect, useState } from "react";
import type { ApiHealth } from "@tamquoc/shared";

const features = [
  { title: "Danh tướng", description: "Chiêu mộ và phát triển các danh tướng Tam Quốc." },
  { title: "Chiến trường", description: "Đội hình chiến thuật, giao tranh theo lượt và tuyệt kỹ." },
  { title: "Tam quốc thế lực", description: "Ngụy – Thục – Ngô tranh đoạt thành trì và quyền lực." },
];

export default function App() {
  const [apiStatus, setApiStatus] = useState("Đang kiểm tra kết nối...");

  useEffect(() => {
    fetch("/api/health")
      .then((response) => response.json() as Promise<ApiHealth>)
      .then((data) => setApiStatus(data.status === "ok" ? "Backend đã kết nối" : "Backend chưa sẵn sàng"))
      .catch(() => setApiStatus("Chưa kết nối được backend"));
  }, []);

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/">HOA LINH <span>三國</span></a>
        <div className="connection"><i />{apiStatus}</div>
      </header>

      <section className="hero">
        <p className="eyebrow">THỜI LOẠN TAM QUỐC · ANH HÙNG XUẤT THẾ</p>
        <h1>TAM QUỐC<br /><em>TRUYỀN KỲ</em></h1>
        <p className="hero-copy">Chiêu mộ hào kiệt. Bày binh bố trận. Định đoạt cục diện thiên hạ.</p>
        <div className="factions" aria-label="Ba thế lực">
          <span className="wei">NGỤY</span><b>·</b><span className="shu">THỤC</span><b>·</b><span className="wu">NGÔ</span>
        </div>
        <span className="coming-soon">NỀN TẢNG ĐANG ĐƯỢC KHỞI TẠO</span>
      </section>

      <section className="feature-grid">
        {features.map((feature, index) => (
          <article className="feature-card" key={feature.title}>
            <span className="feature-index">0{index + 1}</span>
            <h2>{feature.title}</h2>
            <p>{feature.description}</p>
          </article>
        ))}
      </section>
      <footer>HOA LINH · TAM QUỐC TRUYỀN KỲ</footer>
    </main>
  );
}