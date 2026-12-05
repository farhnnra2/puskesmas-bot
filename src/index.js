import express from "express";
import "dotenv/config";
import Groq from "groq-sdk";
import cors from "cors";
import { jawabPesanan } from "./core/brain.js";
import { prosesBatchExcel } from "./services/excelWorker.js";
import { startTelegramBot, bot } from "./adapters/telegram.js";
import { startAdminBot } from "./adapters/telegramAdmin.js";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const app = express();
app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});
app.use(express.static("public"));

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

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: 0.4,
      max_tokens: 450,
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