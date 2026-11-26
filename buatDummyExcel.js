import xlsx from "xlsx";
import fs from "fs";

if (!fs.existsSync("./data")) fs.mkdirSync("./data");

const dataPasienKotor = [
  // Data 1: Normal & valid
  { Nama: "Budi Santoso", NIK: "3328011205900001", No_HP: "081234567890", Poli: "Umum" },
  // Data 2: Jebakan Excel (No HP hilang angka 0 di depan, NIK ada spasi)
  { Nama: "  Siti Aminah ", NIK: " 3328024508950002 ", No_HP: 85712345678, Poli: "Gigi" },
  // Data 3: Jebakan format No HP pakai +62 dan tanda strip
  { Nama: "Ahmad Fauzi", NIK: "3328031011880003", No_HP: "+62 819-9988-7766", Poli: "KIA" },
  // Data 4: Error (NIK kurang dari 16 digit)
  { Nama: "Rina Marlina", NIK: "33280412345", No_HP: "081311223344", Poli: "Umum" },
  // Data 5: Error (Kolom Poli kosong)
  { Nama: "Dedi Kurniawan", NIK: "3328051503920005", No_HP: "082144556677", Poli: "" },
];

const sheet = xlsx.utils.json_to_sheet(dataPasienKotor);
const wb = xlsx.utils.book_new();
xlsx.utils.book_append_sheet(wb, sheet, "Data_Pasien");
xlsx.writeFile(wb, "./data/pasien_input.xlsx");

console.log("✅ File dummy ./data/pasien_input.xlsx berhasil dibuat!");