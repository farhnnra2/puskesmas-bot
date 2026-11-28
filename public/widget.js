(function () {
  // Ganti URL ini jika nanti domain berubah
  const BOT_URL = "https://puskesmas-bot.onrender.com";

  // 1. Suntikkan CSS untuk tombol & popup pojok kanan bawah
  const style = document.createElement("style");
  style.innerHTML = `
    #ptb-chat-btn {
      position: fixed; bottom: 24px; right: 24px; z-index: 99998;
      width: 60px; height: 60px; border-radius: 50%;
      background: linear-gradient(135deg, #0d7a5f, #119977);
      color: #fff; border: none; cursor: pointer;
      box-shadow: 0 6px 20px rgba(13, 122, 95, 0.35);
      font-size: 28px; display: flex; align-items: center; justify-content: center;
      transition: transform 0.2s ease;
    }
    #ptb-chat-btn:hover { transform: scale(1.07); }
    #ptb-chat-box {
      position: fixed; bottom: 96px; right: 24px; z-index: 99999;
      width: 370px; max-width: calc(100vw - 32px);
      height: 540px; max-height: calc(100vh - 120px);
      border-radius: 16px; overflow: hidden;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.18);
      display: none; background: #fff;
    }
    #ptb-chat-box.open { display: block; animation: ptbFadeUp 0.25s ease; }
    #ptb-chat-box iframe { width: 100%; height: 100%; border: none; }
    @keyframes ptbFadeUp {
      from { opacity: 0; transform: translateY(12px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `;
  document.head.appendChild(style);

  // 2. Buat tombol melayang & container iframe
  const btn = document.createElement("button");
  btn.id = "ptb-chat-btn";
  btn.title = "Chat Puskesmas Tegal Barat";
  btn.innerHTML = "💬";

  const box = document.createElement("div");
  box.id = "ptb-chat-box";
  box.innerHTML = `<iframe src="${BOT_URL}" title="Asisten Virtual Puskesmas Tegal Barat"></iframe>`;

  document.body.appendChild(btn);
  document.body.appendChild(box);

  // 3. Toggle buka/tutup popup saat tombol diklik
  let isOpen = false;
  btn.addEventListener("click", () => {
    isOpen = !isOpen;
    box.classList.toggle("open", isOpen);
    btn.innerHTML = isOpen ? "✕" : "💬";
  });
})();