// QR-сканер: виділи код — фоновий скрипт
// Запуск: кнопка на панелі, Alt+Shift+Q або правий клік → «Сканувати QR-код».

const MENU_ID = 'scan-qr';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: 'Сканувати QR-код',
    contexts: ['page', 'image', 'link', 'selection', 'frame']
  });
});

async function startScan(tab) {
  if (!tab || tab.id == null) return;
  try {
    // знімок видимої частини вкладки — по ньому обводимо код
    const shot = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['jsQR.js', 'content.js'] });
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (img) => window.__qrLens && window.__qrLens.start(img),
      args: [shot]
    });
  } catch (err) {
    // службові сторінки (chrome://, магазин розширень, PDF) браузер не дозволяє сканувати
    console.warn('QR-сканер:', err);
    try {
      await chrome.action.setBadgeBackgroundColor({ color: '#d64545', tabId: tab.id });
      await chrome.action.setBadgeText({ text: '!', tabId: tab.id });
      await chrome.action.setTitle({ tabId: tab.id, title: 'На цій сторінці сканувати не можна. Відкрий звичайний сайт.' });
    } catch (e) {}
  }
}

chrome.action.onClicked.addListener(startScan);

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'scan-qr') return;
  if (!tab) [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await startScan(tab);
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === MENU_ID) await startScan(tab);
});

// посилання відкриваємо з фонового скрипта, щоб сторінка не блокувала нову вкладку
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (msg && msg.type === 'open' && /^https?:\/\//i.test(msg.url)) {
      await chrome.tabs.create({ url: msg.url, index: sender.tab ? sender.tab.index + 1 : undefined });
    }
    sendResponse({ ok: true });
  })();
  return true;
});
