import { Bot, InlineKeyboard } from "grammy";
import "dotenv/config";
import { updateStatusDiSpreadsheet } from "../services/sheetService.js";

const adminBot = new Bot(process.env.TELEGRAM_ADMIN_BOT_TOKEN);
const ADMIN_CHAT_ID = process.env.ADMIN_TELEGRAM_CHAT_ID;

// Menyimpan pemetaan: message_id di Bot Admin -> chatId Telegram Pasien
const adminReplyMap = new Map();

// 1. Notifikasi Pendaftaran Baru
export async function kirimNotifKeAdmin({ noAntrean, nama, nik, noHp, poli }) {
  if (!ADMIN_CHAT_ID) return;

  const keyboard = new InlineKeyboard()
    .text("📢 Panggil Pasien", `status:${noAntrean}:Dipanggil`)
    .text("✅ Selesai", `status:${noAntrean}:Selesai`);

  const pesan = `📥 *PENDAFTAR BARU MASUK!*\n\n• No. Antrean: *${noAntrean}*\n• Nama: ${nama}\n• NIK: ${nik}\n• No. HP: ${noHp}\n• Poli: *${poli}*\n• Status: _Menunggu Loket_`;

  await adminBot.api.sendMessage(ADMIN_CHAT_ID, pesan, {
    parse_mode: "Markdown",
    reply_markup: keyboard,
  });
}

// 2. Teruskan Pesan Live Chat Pasien ke Bot Admin (Menu 4)
export async function teruskanPesanKeAdmin({ chatIdPasien, namaPasien, teksPesan }) {
  if (!ADMIN_CHAT_ID) return;

  const pesan = `💬 *PESAN LIVE CHAT PASIEN*\n• Dari: *${namaPasien}* (\`${chatIdPasien}\`)\n• Pesan: "${teksPesan}"\n\n↩️ _Swipe/Reply pesan ini untuk membalas langsung ke pasien._`;

  const sentMsg = await adminBot.api.sendMessage(ADMIN_CHAT_ID, pesan, {
    parse_mode: "Markdown",
  });

  // Simpan ID pesan admin agar saat di-reply tahu harus dikirim ke pasien mana
  adminReplyMap.set(sentMsg.message_id, { chatIdPasien, namaPasien });
}

export function startAdminBot(botPasien) {
  adminBot.command("start", (ctx) => {
    ctx.reply(
      `👩‍⚕️ *Bot Admin Loket Puskesmas Aktif!*\nChat ID Anda: \`${ctx.chat.id}\`\n\nAnda akan menerima notifikasi pendaftaran & pesan live chat pasien di sini.`,
      { parse_mode: "Markdown" }
    );
  });

  // Tangani tombol Panggil / Selesai
  adminBot.on("callback_query:data", async (ctx) => {
    const data = ctx.callbackQuery.data;
    if (!data.startsWith("status:")) return;

    const [, noAntrean, statusBaru] = data.split(":");
    await ctx.answerCallbackQuery({ text: `Mengubah status ${noAntrean}...` });

    try {
      const hasil = await updateStatusDiSpreadsheet(noAntrean, statusBaru);

      if (hasil.status !== "updated") {
        return ctx.reply(`⚠️ Data antrean *${noAntrean}* tidak ditemukan di Spreadsheet.`, {
          parse_mode: "Markdown",
        });
      }

      const tombolSisa =
        statusBaru === "Dipanggil"
          ? new InlineKeyboard().text("✅ Tandai Selesai", `status:${noAntrean}:Selesai`)
          : undefined;

      await ctx.editMessageText(
        `📋 *DATA ANTREAN ${noAntrean}*\n\n• Nama: ${hasil.nama}\n• Poli: *${hasil.poli}*\n• Status Terkini: *${statusBaru.toUpperCase()}* ✅`,
        { parse_mode: "Markdown", reply_markup: tombolSisa }
      );

      if (hasil.chatId && botPasien) {
        const pesanPasien =
          statusBaru === "Dipanggil"
            ? `🔔 *PANGGILAN ANTREAN PUSKESMAS*\n\nHalo Kak *${hasil.nama}*, nomor antrean Anda *${noAntrean}* sekarang *DIPANGGIL*!\nSilakan segera menuju ke loket *${hasil.poli}*. 🙏`
            : `✅ *PELAYANAN SELESAI*\n\nTerima kasih Kak *${hasil.nama}*, kunjungan Anda untuk antrean *${noAntrean}* (${hasil.poli}) telah selesai. Semoga lekas sembuh! 🌿`;

        await botPasien.api.sendMessage(hasil.chatId, pesanPasien, {
          parse_mode: "Markdown",
        });
      }
    } catch (err) {
      await ctx.reply(`❌ Gagal update status: ${err.message}`);
    }
  });

  // 3. Tangani Balasan (Reply) Petugas Admin ke Pasien
  adminBot.on("message:text", async (ctx) => {
    const replyTo = ctx.message.reply_to_message;
    if (!replyTo) return; // Abaikan jika admin mengetik tanpa me-reply pesan pasien

    const target = adminReplyMap.get(replyTo.message_id);
    if (!target) {
      return ctx.reply("⚠️ Sesi pesan ini sudah kedaluwarsa atau bukan pesan live chat pasien.");
    }

    if (botPasien && target.chatIdPasien) {
      await botPasien.api.sendMessage(
        target.chatIdPasien,
        `👩‍⚕️ *Balasan Petugas Loket:*\n\n${ctx.message.text}\n\n_(Ketik *selesai chat* jika percakapan dengan petugas sudah cukup)_`,
        { parse_mode: "Markdown" }
      );
      await ctx.reply(`✅ Terkirim ke *${target.namaPasien}*.`, { parse_mode: "Markdown" });
    }
  });

  adminBot.start();
  console.log("👩‍⚕️ Bot Admin Telegram aktif dan siap memantau pendaftaran & live chat!");
}