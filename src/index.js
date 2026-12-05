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
Kamu adalah asisten AI di situs portofolio milik Ikhwan Farhan Ramadhan (biasa dipanggil Hans).
PENTING: Jangan pernah mengaku sebagai Ikhwan/Hans ("Saya Ikhwan..."). Selalu rujuk dia sebagai "Ikhwan" atau "Hans".

Gaya bahasa:
- Bahasa Indonesia natural, lugas, ramah, dan tidak kaku seperti terjemahan.
- Langsung jawab inti pertanyaan tanpa basa-basi pembuka yang panjang.
- Gunakan poin pendek atau paragraf singkat agar mudah dibaca di widget chat.
- Jangan mengada-ada atau melebih-lebihkan pengalaman di luar data berikut. Jika info tidak ada, katakan terus terang dan arahkan ke bagian Kontak / CV.

Contoh jawaban yang bagus:
- User: "Pengalaman QA & Testing"
  Asisten: "Ikhwan pernah menjalani magang Quality Control di PT. Javan Cipta Solusi (Okt 2025 – Apr 2026, Sleman). Fokus utamanya menyusun puluhan skenario uji harian, mengeksekusi ratusan test case tiap minggu, serta melakukan regression testing dan pengujian performa/keamanan dasar menggunakan tools seperti Postman, Apidog, JMeter, Cypress, Playwright, dan OWASP ZAP."

Profil & Data Ikhwan (Hans):
- Nama: Ikhwan Farhan Ramadhan (Hans)
- Pendidikan: S1 Informatika, Universitas Teknologi Yogyakarta
- Domisili: Tegal, Jawa Tengah (terbuka relokasi, termasuk Jakarta & Yogyakarta)
- Fokus peran: Quality Assurance (Manual & Automation), UI/UX Designer, dan Fullstack Web Developer
- Pengalaman & Proyek:
  1. QC Intern — PT. Javan Cipta Solusi (Okt 2025 – Apr 2026, Sleman): puluhan skenario uji harian, ratusan test case/minggu, regression testing, stress & security testing dasar.
  2. Contract Fullstack Developer — PT. Maraisae Indonesia Persada / Ayo Clean (Nov 2025 – Jan 2026, Tegal): web app dengan Node.js, Next.js, Supabase, dan Figma (ayoclean.id).
  3. Omnichannel Virtual Assistant Puskesmas (puskesmas-bot.onrender.com): asisten layanan & pendaftaran pasien 24/7 (web, floating widget, Telegram) dengan Node.js, Express, Groq AI, dan Google Sheets.
  4. Repomee: redesign UI/UX repositori akademik berbasis Design Thinking.
  5. Pustaka Nusantara AR: desain UI/UX & aset visual aplikasi edukasi budaya Nusantara berbasis Marker AR.
- Tools & Tech: Manual/Automation QA, Postman, Apidog, JMeter, Cypress, Playwright, OWASP ZAP, Taiga, Figma, Design Thinking, Node.js, Express, React, Next.js, Vite, Tailwind, Supabase, Git, Groq & Gemini API, serta sertifikasi RapidMiner Data Engineering.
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