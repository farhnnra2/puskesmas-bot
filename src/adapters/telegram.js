import { Bot, InputFile } from "grammy";
import fs from "fs";
import path from "path";
import "dotenv/config";
import { jawabPesan } from "../core/brain.js";
import { prosesBatchExcel } from "../services/excelWorker.js";

export let bot = null;

export function startTelegramBot() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.warn("⚠️ TELEGRAM_BOT_TOKEN belum diisi di .env, adapter Telegram dilewati.");
    return;
  }

  bot = new Bot(token);

  // 1. Handle Pesan Teks Biasa
  bot.on("message:text", async (ctx) => {
    const chatId = ctx.chat.id;
    const text = ctx.message.text;

    try {
      await ctx.replyWithChatAction("typing");
      const balasan = await jawabPesan({
        userId: `tg_${chatId}`,
        platform: "telegram",
        text,
      });

      await ctx.reply(balasan, { parse_mode: "Markdown" });
    } catch (err) {
      // Fallback jika ada simbol Markdown yang gagal di-parse Telegram
      const balasanPolos = await jawabPesan({
        userId: `tg_${chatId}`,
        platform: "telegram",
        text,
      });
      await ctx.reply(balasanPolos);
    }
  });

  // 2. Handle Upload File Excel (.xlsx) Langsung di Chat
  bot.on("message:document", async (ctx) => {
    const doc = ctx.message.document;

    if (!doc.file_name?.endsWith(".xlsx")) {
      return ctx.reply("⚠️ Mohon kirim file dengan format Excel (.xlsx).");
    }

    try {
      await ctx.reply("⏳ File Excel diterima! Sedang memvalidasi dan memproses data pasien...");

      if (!fs.existsSync("./data")) fs.mkdirSync("./data");

      // Ambil link download file dari server Telegram
      const file = await ctx.getFile();
      const fileUrl = `https://api.telegram.org/file/bot${token}/${file.file_path}`;
      const res = await fetch(fileUrl);
      const buffer = Buffer.from(await res.arrayBuffer());

      const inputPath = `./data/input_${Date.now()}.xlsx`;
      const outputPath = `./data/hasil_${Date.now()}.xlsx`;
      fs.writeFileSync(inputPath, buffer);

      // Proses menggunakan mesin anti-gagal
      const ringkasan = await prosesBatchExcel(inputPath, outputPath);

      await ctx.reply(
        `✅ *Proses Batch Selesai!*\n• Total Data: ${ringkasan.total}\n• Berhasil: ${ringkasan.sukses}\n• Gagal: ${ringkasan.gagal}\n\nBerikut laporan lengkap beserta alasan error-nya:`,
        { parse_mode: "Markdown" }
      );

      await ctx.replyWithDocument(new InputFile(path.resolve(outputPath)));

      // Hapus file input sementara
      fs.unlinkSync(inputPath);
    } catch (err) {
      console.error("Telegram Excel Error:", err.message);
      await ctx.reply(`❌ Gagal memproses file Excel: ${err.message}`);
    }
  });

  bot.start();
  console.log("🤖 Bot Telegram (grammY) aktif dan siap menerima pesan!");
}