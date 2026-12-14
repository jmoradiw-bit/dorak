let deferredPrompt;

window.addEventListener('beforeinstallprompt', (e) => {
  // جلوگیری از نمایش نوار نصب پیش‌فرض مرورگر
  e.preventDefault();
  // ذخیره رویداد برای استفاده بعدی
  deferredPrompt = e;
  
  // نمایش پیام سفارشی شما (در اینجا یک نوار ساده به عنوان مثال)
  showInstallBanner();
});

function showInstallBanner() {
  // از روش دلخواه خود برای نمایش پیام استفاده کنید، مثلاً یک نوار پایین صفحه
  const banner = document.createElement('div');
  banner.id = 'installBanner';
  banner.style.cssText = `
    position: fixed; bottom: 0; left: 0; right: 0;
    background: linear-gradient(135deg, #1a1a2e, #16213e);
    color: #fff; padding: 16px; text-align: center;
    z-index: 99999; font-family: Tahoma;
    border-top: 2px solid #f7bd42;
  `;
  banner.innerHTML = `
    <p style="margin:0 0 10px">📱 شجره نامه درک زی نسخه اپلیکیشن دارد، نصب کنید!</p>
    <button id="installBtn" style="
      background: linear-gradient(90deg, #f7bd42, #ffd700);
      color: #000; border: none; padding: 10px 30px;
      border-radius: 25px; font-weight: bold; cursor: pointer;
      font-size: 16px;
    ">نصب</button>
    <button id="dismissBtn" style="
      background: transparent; color: #aaa; border: none;
      margin-right: 15px; cursor: pointer; font-size: 14px;
    ">فعلاً نه</button>
  `;
  document.body.appendChild(banner);
  
  document.getElementById('installBtn').addEventListener('click', async () => {
    banner.remove();
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      console.log('نتیجه نصب:', outcome);
      deferredPrompt = null; // فقط یک بار قابل استفاده است
    }
  });
  
  document.getElementById('dismissBtn').addEventListener('click', () => {
    banner.remove();
  });
}