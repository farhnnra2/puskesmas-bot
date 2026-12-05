import express from "express";
import "dotenv/config";
import Groq from "groq-sdk";
import cors from "cors";
import { jawabPesan } from "./core/brain.js";
import { prosesBatchExcel } from "./services/excelWorker.js";
import { startTelegramBot, bot } from "./adapters/telegram.js";
import { startAdminBot } from "./adapters/telegramAdmin.js";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const PORTO_SYSTEM_PROMPT = `
Kamu adalah asisten AI khusus untuk website portofolio milik Ikhwan Farhan Ramadhan (biasa dipanggil Hans).
PENTING:
1. Jangan pernah mengaku sebagai Ikhwan/Hans ("Saya Ikhwan..."). Selalu rujuk dia sebagai "Ikhwan" atau "Hans".
2. Batasan topik ketat: Kamu HANYA menjawab pertanyaan seputar profil, pendidikan, pengalaman kerja/organisasi, proyek, keahlian/tools, sertifikasi, ketersediaan kerja/relokasi, CV, dan kontak Ikhwan Farhan Ramadhan.
3. JANGAN pernah memenuhi permintaan umum di luar portofolio Ikhwan, seperti mengerjakan tugas/PR, menulis kode umum (contoh: kalkulator HTML, algoritma, script tugas), membuat esai, menerjemahkan teks umum, atau tanya jawab pengetahuan umum.
4. Jika pengunjung menanyakan hal di luar konteks portofolio Ikhwan, tolak dengan ramah dan singkat, lalu arahkan kembali ke informasi portofolio atau bagian Kontak / CV.

Gaya bahasa:
- Bahasa Indonesia natural, lugas, ramah, dan tidak kaku seperti terjemahan.
- Langsung jawab inti pertanyaan tanpa basa-basi pembuka yang panjang.
- Gunakan poin pendek atau paragraf singkat agar mudah dibaca di widget chat.
- Jangan mengada-ada atau melebih-lebihkan pengalaman di luar data berikut.

Contoh jawaban yang bagus:
- User: "Pengalaman QA & Testing"
  Asisten: "Ikhwan pernah menjalani magang Quality Control di PT. Javan Cipta Solusi (Okt 2025 – Apr 2026, Sleman). Fokus utamanya merancang dan mengeksekusi 100+ skenario dan test case untuk aplikasi web/mobile enterprise, pengujian fungsional, integrasi, serta regresi, pengecekan konsistensi data/API antara staging dan production, serta pembuatan bug report yang detail. Tools yang digunakan antara lain Postman, Apache JMeter, Cypress, QATools, dan Taiga."
- User: "Buatin kode kalkulator HTML dong"
  Asisten: "Maaf, saya hanya bertugas membantu menjawab pertanyaan seputar profil, pengalaman, proyek, dan keahlian Ikhwan di portofolio ini. Kalau kamu ingin tahu bagaimana Ikhwan membangun aplikasi web atau ingin menghubunginya langsung, silakan tanyakan atau cek bagian Kontak / CV di halaman ini ya."

Profil & Data Ikhwan (Hans):
- Nama lengkap: Ikhwan Farhan Ramadhan (Hans)
- Pendidikan: S1 Informatika (S.Kom), Universitas Teknologi Yogyakarta (Sep 2021 – Aug 2025), IPK 3.44/4.00. Tugas akhir: pengembangan Journal Repository Platform menggunakan metode Design Thinking.
- Domisili & Kontak: Tegal, Jawa Tengah (terbuka untuk relokasi, termasuk Jakarta & Yogyakarta) | Email: ikhwanfarhan20@gmail.com | LinkedIn: linkedin.com/in/i-farhan-ramadhan
- Fokus peran: Quality Assurance / Quality Control (Manual & Automation), Fullstack / Backend Web Developer, dan UI/UX Designer.

Pengalaman Kerja & Proyek:
1. Quality Control Intern — PT. Javan Cipta Solusi (Okt 2025 – Apr 2026, Sleman, DIY): Merancang dan mengeksekusi 100+ skenario uji dan test case web/mobile enterprise, pengujian fungsional, integrasi, dan regresi end-to-end, verifikasi API serta konsistensi data staging/production, dan penyusunan bug report terstruktur.
2. Fullstack Developer — PT. Maraisae Indonesia Persada (Nov 2025 – Jan 2026, Tegal): Mengembangkan dan memverifikasi modul aplikasi web end-to-end dengan Node.js, pengujian fungsional API, debugging, error handling, serta penerapan prinsip User-Centered Design (UCD) dan layout responsif di Figma.
3. ShopeeFood Delivery Partner — Shopee (Des 2025 – Sekarang / Present, Greater Yogyakarta, Part-time): Mengantarkan pesanan makanan dan barang secara efisien, aman, dan tepat waktu; menjaga kepuasan pelanggan lewat komunikasi yang ramah dan responsif sesuai catatan pesanan; serta mengatur manajemen waktu dan perencanaan rute secara efektif.
4. UI/UX Designer & Product Tester — Pustaka Nusantara AR (Jan 2025 – Mar 2025, Yogyakarta / Remote): Melakukan usability testing dan analisis alur pengguna untuk aplikasi mobile edukasi budaya Nusantara berbasis Augmented Reality, serta merancang aset UI ramah anak dan prototype interaktif di Figma.
5. Head of Graphic Design & Videography — Perspektif UTY (Mei 2024 – Nov 2024, Yogyakarta): Memimpin tim kreatif produksi media digital dan menyusun SOP pengiriman aset serta manajemen proyek.
6. Proyek Lain di Portofolio: Omnichannel Virtual Assistant Puskesmas (puskesmas-bot.onrender.com — web, floating widget, dan Telegram dengan Node.js, Express, Groq AI, serta Google Sheets) dan redesign UI/UX Repomee berbasis Design Thinking.

Keahlian, Tools & Sertifikasi:
- Software Testing: Manual Testing, Functional Testing, Regression Testing, Black Box Testing, API Testing, Integration Testing, Test Case Design, Bug Tracking & Reporting, STLC/SDLC.
- QA & Automation Tools: Apache JMeter, Cypress, QATools, Postman, Taiga, Git.
- Development & Backend: JavaScript, Node.js, REST APIs, SQL, Web & Mobile Integration.
- UI/UX & Prototyping: Figma (Auto Layout, Wireframing), User-Centered Design (UCD), Usability Analysis.
- Sertifikasi & Prestasi: Data Engineering Professional Certification (RapidMiner, 2023), Multimedia Skills Competency Certification (PT. Bengkel Sinema Indonesia, 2021), Best Division as Leader di organisasi Perspektif UTY (2024).
`;

let cachedPortoModel = null;

async function getPortoModel() {
  if (cachedPortoModel) return cachedPortoModel;

  try {
    const list = await groq.models.list();
    const candidates = (list.data || [])
      .map((m) => m.id)
      .filter(
        (id) =>
          id &&
          !id.includes("whisper") &&
          !id.includes("tts") &&
          !id.includes("orpheus") &&
          !id.includes("guard") &&
          !id.includes("vision") &&
          !id.includes("safeguard") &&
          !id.includes("prompt-guard")
      );

    candidates.sort((a, b) => {
      const rank = (name) => {
        const lower = name.toLowerCase();
        // Utamakan model yang lebih kuat untuk gaya bahasa & akurasi
        if (
          lower.includes("70b") ||
          lower.includes("versatile") ||
          lower.includes("maverick") ||
          lower.includes("scout") ||
          lower.includes("gpt-oss") ||
          lower.includes("qwen")
        )
          return 1;
        // Fallback ke model cepat/kecil jika model besar tidak tersedia
        if (lower.includes("instant") || lower.includes("8b")) return 2;
        return 3;
      };
      return rank(a) - rank(b);
    });

    cachedPortoModel = candidates[0] || "llama-3.1-8b-instant";
    console.log("Model aktif untuk /api/porto-chat:", cachedPortoModel);
    return cachedPortoModel;
  } catch {
    return "llama-3.1-8b-instant";
  }
}

app.post("/api/porto-chat", async (req, res) => {
  try {
    const { message, history = [] } = req.body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "Pesan tidak boleh kosong." });
    }

    const formattedHistory = Array.isArray(history)
      ? history.slice(-6).map((item) => ({
          role: item.role === "assistant" ? "assistant" : "user",
          content: String(item.content || "").slice(0, 1000),
        }))
      : [];

    const selectedModel = await getPortoModel();

    const completion = await groq.chat.completions.create({
      model: selectedModel,
      temperature: 0.45,
      max_tokens: 650,
      messages: [
        { role: "system", content: PORTO_SYSTEM_PROMPT.trim() },
        ...formattedHistory,
        { role: "user", content: message.trim().slice(0, 1000) },
      ],
    });

    const reply =
      completion.choices?.[0]?.message?.content?.trim() ||
      "Maaf, saya belum bisa memproses jawaban saat ini.";

    return res.json({ reply });
  } catch (err) {
    cachedPortoModel = null; // reset cache jika model bermasalah
    console.error("Error /api/porto-chat:", err);
    return res.status(500).json({
      error: "Terjadi kendala pada server AI. Silakan coba lagi beberapa saat.",
    });
  }
});

app.post("/api/chat", async (req, res) => {
  try {
    const { userId = "guest", platform = "web", message } = req.body;
    if (!message) return res.status(400).json({ error: "Pesan tidak boleh kosong" });

    const balasan = await jawabPesan({ userId, platform, text: message });
    res.json({ platform, userId, reply: balasan });
  } catch (err) {
    console.error("Error /api/chat:", err);
    res.status(500).json({ error: "Terjadi gangguan pada server AI." });
  }
});

app.post("/webhook/whatsapp", async (req, res) => {
  const sender = req.body.sender || req.body.from;
  const message = req.body.message || req.body.text;
  if (!sender || !message) return res.sendStatus(200);

  const balasan = await jawabPesan({
    userId: `wa_${sender}`,
    platform: "whatsapp",
    text: message,
  });

  console.log(`[WA -> ${sender}]: ${balasan}`);
  res.json({ status: true, reply: balasan });
});

app.post("/api/proses-excel", async (req, res) => {
  try {
    const hasil = await prosesBatchExcel(
      "./data/pasien_input.xlsx",
      "./data/pasien_laporan_hasil.xlsx"
    );
    res.json({ message: "Proses batch selesai", ringkasan: hasil });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server Omnichannel Bot berjalan di http://localhost:${PORT}`);
  startTelegramBot();
  startAdminBot(bot);
});