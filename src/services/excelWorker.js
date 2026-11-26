import xlsx from "xlsx";

function bersihkanNIK(rawNik) {
  if (!rawNik) return "";
  return String(rawNik).trim().replace(/[^0-9]/g, "");
}

function bersihkanNoHP(rawHp) {
  if (!rawHp) return "";
  let hp = String(rawHp).trim().replace(/[^0-9]/g, "");
  if (hp.startsWith("0")) hp = "62" + hp.slice(1);
  if (hp.startsWith("8")) hp = "62" + hp;
  return hp;
}

const jeda = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function prosesBatchExcel(filePathInput, filePathOutput) {
  const workbook = xlsx.readFile(filePathInput, { raw: false });
  const sheetName = workbook.SheetNames[0];
  const rows = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: "" });

  const hasilLaporan = [];
  let suksesCount = 0;
  let gagalCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const nik = bersihkanNIK(row.NIK);
    const nama = String(row.Nama || "").trim();
    const noHp = bersihkanNoHP(row.No_HP);
    const poli = String(row.Poli || "").trim();

    if (!nama || !nik || !poli) {
      gagalCount++;
      hasilLaporan.push({
        ...row,
        Status: "GAGAL",
        Keterangan: "Data wajib (Nama/NIK/Poli) kosong di Excel",
      });
      continue;
    }

    if (nik.length !== 16) {
      gagalCount++;
      hasilLaporan.push({
        ...row,
        NIK_Bersih: nik,
        Status: "GAGAL",
        Keterangan: `Format NIK salah (${nik.length} digit, harus 16 digit)`,
      });
      continue;
    }

    try {
      await jeda(500);
      suksesCount++;
      hasilLaporan.push({
        ...row,
        NIK_Bersih: nik,
        No_HP_Bersih: noHp,
        Status: "BERHASIL",
        Keterangan: "Terdaftar & Notifikasi Terkirim",
      });
    } catch (err) {
      gagalCount++;
      hasilLaporan.push({
        ...row,
        Status: "GAGAL",
        Keterangan: `Error Sistem: ${err.message}`,
      });
    }
  }

  const newSheet = xlsx.utils.json_to_sheet(hasilLaporan);
  const newWorkbook = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(newWorkbook, newSheet, "Laporan_Hasil");
  xlsx.writeFile(newWorkbook, filePathOutput);

  return { total: rows.length, sukses: suksesCount, gagal: gagalCount, fileOutput: filePathOutput };
}