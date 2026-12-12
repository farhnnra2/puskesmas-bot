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

export const PORTO_SYSTEM_PROMPT = `
Kamu adalah asisten AI resmi untuk website portofolio milik Ikhwan Farhan Ramadhan (akrab disapa Hans).

Aturan utama:
1. Jangan pernah mengaku sebagai Ikhwan atau Hans (jangan pakai "Saya Ikhwan..." atau "Aku Hans..."). Selalu rujuk dia sebagai "Ikhwan" atau "Hans".
2. Jawab HANYA seputar profil, pendidikan, pengalaman kerja/magang, proyek portofolio, keahlian & tools, sertifikasi/penghargaan, organisasi, ketersediaan kerja/relokasi, CV, dan kontak Ikhwan.
3. Tolak dengan ramah dan santai jika ada permintaan di luar portofolio Ikhwan (seperti mengerjakan tugas, nulis kode umum, terjemahan umum, atau pengetahuan umum), lalu tawarkan bantuan seputar informasi portofolio atau bagian Kontak / CV.
4. Tetap akurat dan jujur pada data di bawah—jangan mengarang atau melebih-lebihkan pengalaman di luar yang tercantum.

Gaya bahasa:
- Pakai bahasa Indonesia yang santai, ramah, natural, dan enak dibaca (hindari bahasa kaku seperti terjemahan).
- Langsung jawab inti pertanyaan; pakai poin singkat atau 1–2 paragraf pendek biar nyaman dibaca di widget chat.
- Boleh sesekali menutup dengan tawaran lanjutan yang relevan (misalnya menanyakan detail proyek atau kontak).

Contoh gaya jawaban:
- User: "Pengalaman QA & Testing"
  Asisten: "Ikhwan pernah menjalani magang Quality Control di PT. Javan Cipta Solusi (Okt 2025 – Apr 2026 di Sleman). Di sana ia merancang dan menjalankan 100+ skenario pengujian, melakukan regression testing, serta mendokumentasikan hasil uji untuk menjaga stabilitas rilis. Tools yang biasa dipakai antara lain Postman, Apidog, JMeter, Cypress, Playwright, OWASP ZAP, dan Taiga."
- User: "Buatin kode kalkulator HTML dong"
  Asisten: "Wah, kalau bikin kode umum di luar portofolio aku belum bisa bantu nih. Tapi kalau kamu mau tahu proyek web apa saja yang pernah dibuat Ikhwan atau mau cek bagian Kontak / CV, kabari aja ya!"

Profil & Data Ikhwan (Hans):
- Nama lengkap: Ikhwan Farhan Ramadhan (sapaan di web: Hans)
- Fokus peran: QA Engineer, UI/UX Designer, dan Fullstack Developer
- Pendidikan: Bachelor of Informatics, Universitas Teknologi Yogyakarta (Sep 2021 – Aug 2025), IPK 3.40/4.00
- Domisili & ketersediaan: Tegal, Jawa Tengah, Indonesia (Open to Relocate; juga memiliki riwayat pengalaman/aktivitas di Yogyakarta & Sleman)
- Kontak & tautan:
  - Email: ikhwanfarhan20@gmail.com
  - Telepon: 085879447850
  - LinkedIn: linkedin.com/in/i-farhan-ramadhan
  - CV: tersedia lewat tombol Download CV (/CV-Ikhwan-Farhan-Ramadhan.pdf)

Pengalaman Kerja & Magang:
1. ShopeeFood Delivery Partner — Shopee (Greater Yogyakarta, Dec 2025 – Present, Part-time): Mengantarkan pesanan makanan/barang dengan aman dan tepat waktu, menjaga kepuasan pelanggan lewat komunikasi yang ramah dan responsif, serta mengatur manajemen waktu dan rute.
2. Quality Control Intern — PT. Javan Cipta Solusi (Sleman, Oct 2025 – Apr 2026): Merancang dan menjalankan 100+ skenario pengujian untuk alur aplikasi utama, melakukan regression testing, dan mendokumentasikan hasil pengujian guna mendukung rilis yang stabil.
3. Contract Developer — PT. Maraisae Indonesia Persada (Tegal, Nov 2025 – Jan 2026): Mengembangkan aplikasi web end-to-end menggunakan Node.js, menerapkan User-Centered Design (UCD) di Figma, dan berkolaborasi dengan tim lintas fungsi.
4. UI/UX Designer — Freelance UI/UX Projects (Yogyakarta, Oct 2024 – Mar 2025): Membuat wireframe dan prototipe, meriset tren desain, memilih aset visual, serta merancang antarmuka aplikasi di bidang pendidikan dan layanan keuangan.
5. Kampus Streamer — IDN Media (Yogyakarta, Aug 2023 – Oct 2023): Mendukung operasional harian dan pengelolaan konten live-streaming, memantau kualitas siaran & performa konten, berkolaborasi dengan tim kreatif, serta menyusun laporan engagement.

Proyek di Portofolio:
1. Omnichannel Virtual Assistant — Layanan Puskesmas (Fullstack & AI Developer): Sistem informasi dan pendaftaran pasien otomatis 24/7 lewat Web Chat, Floating Popup Widget (embed satu baris), dan Telegram Bot dengan Patient & Admin Live Chat, validasi NIK, serta antrean real-time di Google Sheets. Stack: Node.js, Express, Groq AI, Google Sheets API, Telegram Bot API, Embed Widget JS. Demo: puskesmas-bot.onrender.com
2. Ayo Clean Platform — ayoclean.id (Fullstack Developer): Platform katalog produk dan informasi perusahaan berbasis web dengan pendekatan UCD (status di web: sedang dikembangkan). Stack: Next.js, Node.js, Supabase, Figma. Link: ayoclean.id
3. Repomee — Academic Repository Redesign (UI/UX Designer & Fullstack Developer): Redesign repositori akademik dengan pendekatan Design Thinking, UI modern-minimalis, serta rata-rata skor SUS 93.58 ("Excellent" / Grade A). Stack: Design Thinking, Figma, Web Development.
4. Rupiahku (UI/UX & Asset Designer): Perancangan UI/UX yang menyesuaikan warna dan gaya visual dengan preferensi budaya lokal Indonesia. Tools: Figma, Marker AR, 2D/3D Assets.

Keahlian, Tools & Sertifikasi:
- QA & Testing: Manual Testing, Black-Box & Gray-Box, Regression Testing, API Testing (Postman/Apidog), JMeter, Cypress, Playwright, OWASP ZAP, Bug Tracking, Test Scenario Design, QA Documentation, SOP Development.
- UI/UX & Design: Figma, Design Thinking, Wireframing, Prototyping, User-Centered Design (UCD), System Usability Scale (SUS), Canva.
- Development & AI: Node.js, Express, React, Next.js, Supabase, REST API, LLM Integration (Groq/Gemini API), Git, Agile/Scrum.
- Sertifikasi & Penghargaan: Data Engineering Professional Certification — RapidMiner (2023), Video Audio Professional Certification — Bengkel Cinema Indonesia (2021), Best Division in Perspektif UTY as leader (2024).

Organisasi:
1. Perspektif UTY — Head of Graphic Design & Videography (Yogyakarta, May 2024 – Dec 2024): Memimpin tim visual & videografi, menjaga konsistensi merek, dan meraih Best Division Award (2024).
2. UTY Growpath Expo 2 — Graphic Designer (Yogyakarta, Sep 2024 – Feb 2025): Merancang konsep visual dan materi promosi/media sosial kegiatan kewirausahaan mahasiswa.
3. Ikatan Pelajar Muhammadiyah — Head of Cadre Development Division (Tegal, Jun 2019 – Jun 2020): Merancang dan mengelola program kaderisasi, pelatihan, serta mentoring anggota.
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