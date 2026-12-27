const BG_DB_NAME = 'alatext_bg_db';
const BG_STORE_NAME = 'pending_push_messages';

function openBgDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(BG_DB_NAME, 1);
    req.onupgradeneeded = function(event) {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(BG_STORE_NAME)) {
        db.createObjectStore(BG_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = function(event) {
      resolve(event.target.result);
    };
    req.onerror = function(event) {
      reject(event.target.error);
    };
  });
}

async function savePushMessageToIDB(msgRecord) {
  try {
    const db = await openBgDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(BG_STORE_NAME, 'readwrite');
      const store = tx.objectStore(BG_STORE_NAME);
      store.put(msgRecord);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (e) {
    console.warn('SW savePushMessageToIDB error:', e);
  }
}

self.addEventListener('install', function(event) {
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  const KEEP_CACHES = new Set(['alatext-wallpapers-v1']);
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames
          .filter(function(cacheName) {
            return !KEEP_CACHES.has(cacheName);
          })
          .map(function(cacheName) {
            return caches.delete(cacheName);
          })
      );
    }).then(function() {
      return clients.claim();
    })
  );
});

self.addEventListener('fetch', function(event) {
  // Pass-through to network
});

self.addEventListener('push', function(event) {
  if (!event.data) return;

  event.waitUntil(
    (async function() {
      try {
        let data = {};
        try {
          data = event.data.json();
        } catch (jsonErr) {
          const rawText = event.data.text();
          data = { title: 'AlaText', body: rawText || 'New message' };
        }

        const chatId = data.chat_id || data.data?.chat_id || 'default';
        const senderName = data.sender_name || data.title || 'AlaText';
        const senderId = data.sender_id || data.data?.sender_id || '';
        const newMsgText = data.body || 'New message';
        const msgType = data.msg_type || data.type || data.data?.type || 'text';
        const createdAt = data.created_at || data.data?.created_at || new Date().toISOString();
        const messageId = data.message_id || data.id || data.data?.message_id || `push_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const tag = `chat_${chatId}`;

        // Persist incoming message locally in IndexedDB immediately so it is available offline
        const msgRecord = {
          id: messageId,
          chat_id: chatId,
          sender_id: senderId,
          sender_name: senderName,
          content: newMsgText,
          type: msgType,
          created_at: createdAt,
          timestamp: new Date(createdAt).getTime() || Date.now(),
        };

        if (chatId !== 'default') {
          await savePushMessageToIDB(msgRecord);
          try {
            const openClients = await clients.matchAll({ type: 'window', includeUncontrolled: true });
            for (const client of openClients) {
              client.postMessage({ type: 'ALATEXT_PUSH_RECEIVED', message: msgRecord });
            }
          } catch (e) {}
        }

        // Fetch existing active notification for this chat thread
        const existingNotifs = await self.registration.getNotifications({ tag });
        let messages = [newMsgText];

        if (existingNotifs && existingNotifs.length > 0) {
          const oldData = existingNotifs[0].data || {};
          if (Array.isArray(oldData.messages)) {
            messages = [...oldData.messages, newMsgText];
          } else if (existingNotifs[0].body) {
            messages = [existingNotifs[0].body, newMsgText];
          }
        }

        // Format combined multiline notification body (showing up to 4 recent message lines)
        const recentMsgs = messages.slice(-4);
        const combinedBody = recentMsgs.join('\n');
        const count = messages.length;
        const title = count > 1 ? `${senderName} (${count} new messages)` : senderName;

        const options = {
          body: combinedBody,
          icon: '/icon.png',
          badge: '/icon.png',
          tag: tag,
          renotify: true,
          data: {
            url: data.url || (chatId !== 'default' ? `/chat?id=${chatId}` : '/'),
            chat_id: chatId,
            messages: messages,
          },
        };

        await self.registration.showNotification(title, options);
      } catch (e) {
        console.error('Push notification bundling error:', e);
      }
    })()
  );
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async function(windowClients) {
      for (var i = 0; i < windowClients.length; i++) {
        var client = windowClients[i];
        if ('focus' in client) {
          await client.focus();
          try {
            client.postMessage({
              type: 'ALATEXT_OPEN_CHAT',
              url: targetUrl,
              chat_id: event.notification.data?.chat_id,
            });
          } catch (e) {}
          return client;
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
