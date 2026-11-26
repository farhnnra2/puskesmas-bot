import "dotenv/config";

export async function simpanKeSpreadsheet(dataPasien) {
  const url = process.env.GSHEET_WEBHOOK_URL;
  if (!url) throw new Error("GSHEET_WEBHOOK_URL belum diatur di .env");

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(dataPasien),
    redirect: "follow",
  });

  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Respon Spreadsheet bukan JSON.");
  }
}

export async function updateStatusDiSpreadsheet(noAntrean, statusBaru) {
  const url = process.env.GSHEET_WEBHOOK_URL;
  if (!url) throw new Error("GSHEET_WEBHOOK_URL belum diatur di .env");

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      action: "UPDATE_STATUS",
      noAntrean,
      statusBaru,
    }),
    redirect: "follow",
  });

  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Respon Spreadsheet bukan JSON.");
  }
}

export async function cekStatusDiSpreadsheet(nik) {
  const url = process.env.GSHEET_WEBHOOK_URL;
  if (!url) throw new Error("GSHEET_WEBHOOK_URL belum diatur di .env");

  const res = await fetch(`${url}?nik=${encodeURIComponent(nik)}`, {
    method: "GET",
    redirect: "follow",
  });

  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Respon Spreadsheet bukan JSON.");
  }
}