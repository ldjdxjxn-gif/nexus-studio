/**
 * Admin Panel Logic: Auth, Orders Management, Real-Time Client Messenger, AI Settings
 */
(function () {
  const store = window.StudioStore;
  let activeOrderId = null;

  const loginScreen = document.getElementById('loginScreen');
  const adminShell = document.getElementById('adminShell');
  const loginForm = document.getElementById('loginForm');
  const logoutBtn = document.getElementById('logoutBtn');
  const ordersList = document.getElementById('ordersList');
  const ordersCount = document.getElementById('ordersCount');

  const emptyWorkspace = document.getElementById('emptyWorkspace');
  const activeChatWrap = document.getElementById('activeChatWrap');
  const chatClientName = document.getElementById('chatClientName');
  const chatClientContact = document.getElementById('chatClientContact');
  const orderStatusSelect = document.getElementById('orderStatusSelect');
  const orderMetaBar = document.getElementById('orderMetaBar');
  const adminChatMessages = document.getElementById('adminChatMessages');
  const adminReplyForm = document.getElementById('adminReplyForm');
  const adminReplyInput = document.getElementById('adminReplyInput');
  const deleteOrderBtn = document.getElementById('deleteOrderBtn');
  const demoOrderBtn = document.getElementById('demoOrderBtn');
  const toastEl = document.getElementById('toast');

  // Settings modal
  const settingsModal = document.getElementById('settingsModal');
  const openSettingsBtn = document.getElementById('openSettingsBtn');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const settingsForm = document.getElementById('settingsForm');
  const aiProviderSelect = document.getElementById('aiProviderSelect');
  const aiApiKeyInput = document.getElementById('aiApiKeyInput');
  const tgUsernameInput = document.getElementById('tgUsernameInput');
  const tgBotTokenInput = document.getElementById('tgBotTokenInput');
  const tgChatIdInput = document.getElementById('tgChatIdInput');
  const testTgBtn = document.getElementById('testTgBtn');
  const newAdminPass = document.getElementById('newAdminPass');

  // Tabs & Activity View
  const tabChatsBtn = document.getElementById('tabChatsBtn');
  const tabActivityBtn = document.getElementById('tabActivityBtn');
  const chatsView = document.getElementById('chatsView');
  const activityView = document.getElementById('activityView');
  const visitsList = document.getElementById('visitsList');
  const visitsCount = document.getElementById('visitsCount');
  const clearVisitsBtn = document.getElementById('clearVisitsBtn');
  const allMessagesFeed = document.getElementById('allMessagesFeed');
  const allMessagesCount = document.getElementById('allMessagesCount');
  const clearUnreadBtn = document.getElementById('clearUnreadBtn');

  function showToast(text) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    setTimeout(() => toastEl.classList.remove('show'), 3200);
  }

  function formatTime(iso) {
    return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // =========================================================================
  // Auth
  // =========================================================================
  function checkAuth() {
    const isAuthed = sessionStorage.getItem(store.KEYS.ADMIN_AUTH) === '1';
    loginScreen.style.display = isAuthed ? 'none' : 'grid';
    adminShell.classList.toggle('active', isAuthed);
    if (isAuthed) {
      renderOrders();
      renderActivityView();
      if (activeOrderId) renderActiveChat();
    }
  }

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const u = document.getElementById('loginUser').value.trim();
    const p = document.getElementById('loginPass').value;
    const settings = store.getSettings();

    if (u === settings.adminLogin && p === settings.adminPass) {
      sessionStorage.setItem(store.KEYS.ADMIN_AUTH, '1');
      checkAuth();
      showToast('Добро пожаловать в админ-панель!');
    } else {
      showToast('❌ Неверный логин или пароль');
    }
  });

  logoutBtn.addEventListener('click', () => {
    sessionStorage.removeItem(store.KEYS.ADMIN_AUTH);
    checkAuth();
  });

  // =========================================================================
  // Orders List & Chat
  // =========================================================================
  const statusLabels = {
    new: ['Новый', 'st-new'],
    discussing: ['Обсуждение', 'st-discussing'],
    in_progress: ['В работе', 'st-in_progress'],
    done: ['Готов', 'st-done'],
  };

  function renderOrders() {
    const orders = store.getOrders();
    ordersCount.textContent = orders.length;

    if (orders.length === 0) {
      ordersList.innerHTML = `
        <div style="text-align: center; padding: 30px 12px; color: var(--text-muted); font-size: 0.9rem;">
          Заявок пока нет. Нажмите «+ Тест-клиент» или оформите заказ на сайте.
        </div>
      `;
      return;
    }

    ordersList.innerHTML = orders
      .map((o) => {
        const [stText, stClass] = statusLabels[o.status] || statusLabels.new;
        const lastMsg = o.messages[o.messages.length - 1];
        const unread = o.unreadByAdmin || 0;
        return `
          <div class="order-item ${o.id === activeOrderId ? 'active' : ''}" data-id="${o.id}">
            <div class="order-item-top">
              <strong>${escapeHtml(o.clientName)}</strong>
              <div style="display: flex; align-items: center; gap: 6px;">
                ${unread > 0 ? `<span class="unread-badge">${unread}</span>` : ''}
                <span class="status-pill ${stClass}">${stText}</span>
              </div>
            </div>
            <div style="font-size: 0.82rem; color: var(--accent-secondary); margin-bottom: 4px;">
              ${escapeHtml(o.siteTypeLabel)} · ${escapeHtml(o.budget)}
            </div>
            <div style="font-size: 0.8rem; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
              ${lastMsg ? escapeHtml(lastMsg.text) : ''}
            </div>
          </div>
        `;
      })
      .join('');

    ordersList.querySelectorAll('.order-item').forEach((item) => {
      item.addEventListener('click', () => {
        activeOrderId = item.dataset.id;
        store.markRead(activeOrderId, 'admin');
        renderOrders();
        renderActiveChat();
      });
    });
  }

  function renderActiveChat() {
    const orders = store.getOrders();
    const order = orders.find((o) => o.id === activeOrderId);

    if (!order) {
      emptyWorkspace.style.display = 'grid';
      activeChatWrap.style.display = 'none';
      return;
    }

    emptyWorkspace.style.display = 'none';
    activeChatWrap.style.display = 'flex';

    chatClientName.textContent = `${order.clientName} (${order.id})`;
    chatClientContact.textContent = `Контакт: ${order.contact}`;
    orderStatusSelect.value = order.status;

    const opts = order.options && order.options.length ? order.options.join(', ') : 'Без доп. модулей';
    orderMetaBar.innerHTML = `
      <span>📦 <strong>${escapeHtml(order.siteTypeLabel)}</strong></span>
      <span>💰 <strong>${escapeHtml(order.budget)}</strong></span>
      <span>⏱️ ${escapeHtml(order.deadline)}</span>
      <span>🧩 ${escapeHtml(opts)}</span>
    `;

    // Note: in admin view, admin messages are on the right ('user' class) and client messages on the left ('bot' class)
    adminChatMessages.innerHTML = order.messages
      .map(
        (m) => `
        <div class="msg ${m.sender === 'admin' ? 'user' : 'bot'}">
          <div>${escapeHtml(m.text).replace(/\n/g, '<br>')}</div>
          <div class="msg-meta" style="display: flex; align-items: center; justify-content: flex-end; gap: 8px;">
            <span>${m.sender === 'admin' ? 'Вы (Админ)' : escapeHtml(order.clientName)} · ${formatTime(m.time)}</span>
            <button type="button" class="del-msg-btn" data-order-id="${order.id}" data-msg-id="${m.id}" title="Удалить сообщение" style="background:none; border:none; color:#fca5a5; cursor:pointer; font-size:0.78rem; padding:0;">🗑️</button>
          </div>
        </div>
      `
      )
      .join('');

    adminChatMessages.querySelectorAll('.del-msg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        store.deleteMessage(btn.dataset.orderId, btn.dataset.msgId);
        renderOrders();
        renderActiveChat();
        renderActivityView();
        showToast('Сообщение удалено');
      });
    });

    adminChatMessages.scrollTop = adminChatMessages.scrollHeight;
  }

  adminReplyForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!activeOrderId) return;
    const text = adminReplyInput.value.trim();
    if (!text) return;
    adminReplyInput.value = '';
    store.addMessage(activeOrderId, 'admin', text);
    renderOrders();
    renderActiveChat();
  });

  orderStatusSelect.addEventListener('change', () => {
    if (!activeOrderId) return;
    store.updateOrderStatus(activeOrderId, orderStatusSelect.value);
    renderOrders();
    showToast('Статус заказа обновлён');
  });

  deleteOrderBtn.addEventListener('click', () => {
    if (!activeOrderId) return;
    store.deleteOrder(activeOrderId);
    activeOrderId = null;
    renderOrders();
    renderActiveChat();
    showToast('Заказ удалён');
  });

  demoOrderBtn.addEventListener('click', () => {
    const o = store.createDemoOrder();
    activeOrderId = o.id;
    store.markRead(o.id, 'admin');
    renderOrders();
    renderActiveChat();
    showToast('Создан тестовый клиент!');
  });

  // =========================================================================
  // Tabs & Activity / All Messages View
  // =========================================================================
  function switchTab(tab) {
    const isChats = tab === 'chats';
    chatsView.style.display = isChats ? 'grid' : 'none';
    activityView.style.display = isChats ? 'none' : 'grid';
    tabChatsBtn.className = `btn btn-sm ${isChats ? 'btn-primary' : 'btn-secondary'}`;
    tabActivityBtn.className = `btn btn-sm ${!isChats ? 'btn-primary' : 'btn-secondary'}`;
    if (!isChats) renderActivityView();
  }

  tabChatsBtn.addEventListener('click', () => switchTab('chats'));
  tabActivityBtn.addEventListener('click', () => switchTab('activity'));

  clearVisitsBtn.addEventListener('click', () => {
    store.clearVisits();
    renderActivityView();
    showToast('Журнал посещений очищен');
  });

  clearUnreadBtn.addEventListener('click', () => {
    store.clearAllUnread();
    renderOrders();
    renderActivityView();
    showToast('Все новые уведомления сброшены');
  });

  function renderActivityView() {
    const visits = store.getVisits();
    visitsCount.textContent = visits.length;
    if (visits.length === 0) {
      visitsList.innerHTML = `<div style="text-align:center; padding: 28px; color: var(--text-muted);">Посещений пока нет</div>`;
    } else {
      visitsList.innerHTML = visits
        .map(
          (v) => `
          <div class="order-item" style="cursor: default;">
            <div class="order-item-top">
              <strong>Гость ${escapeHtml(v.clientId)}</strong>
              <span class="tag">${formatTime(v.time)}</span>
            </div>
            <div style="font-size: 0.85rem; color: var(--accent-secondary); margin-bottom: 4px;">
              ${escapeHtml(v.action)}
            </div>
            <div style="font-size: 0.76rem; color: var(--text-muted);">
              Экран: ${escapeHtml(v.screen)} · ${escapeHtml(v.device)}
            </div>
          </div>
        `
        )
        .join('');
    }

    const orders = store.getOrders();
    const feed = [];
    orders.forEach((o) => {
      (o.messages || []).forEach((m) => {
        if (m.sender === 'client') {
          feed.push({
            orderId: o.id,
            msgId: m.id,
            clientName: o.clientName,
            contact: o.contact,
            budget: o.budget,
            siteTypeLabel: o.siteTypeLabel,
            text: m.text,
            time: m.time,
          });
        }
      });
    });
    feed.sort((a, b) => new Date(b.time) - new Date(a.time));
    allMessagesCount.textContent = feed.length;

    if (feed.length === 0) {
      allMessagesFeed.innerHTML = `<div style="text-align:center; padding: 28px; color: var(--text-muted);">Сообщений от покупателей пока нет</div>`;
    } else {
      allMessagesFeed.innerHTML = feed
        .map(
          (item) => `
          <div class="order-item feed-jump" data-id="${item.orderId}">
            <div class="order-item-top">
              <strong>${escapeHtml(item.clientName)} (${item.orderId})</strong>
              <span class="tag">${formatTime(item.time)}</span>
            </div>
            <div style="font-size: 0.8rem; color: var(--accent-secondary); margin-bottom: 6px;">
              ${escapeHtml(item.siteTypeLabel)} · ${escapeHtml(item.budget)} · ${escapeHtml(item.contact)}
            </div>
            <div style="font-size: 0.86rem; color: var(--text-primary); margin-bottom: 10px;">
              ${escapeHtml(item.text).replace(/\n/g, '<br>')}
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span style="font-size: 0.78rem; color: var(--accent-secondary);">Нажмите, чтобы открыть чат →</span>
              <button type="button" class="btn btn-secondary btn-sm feed-del-btn" data-order-id="${item.orderId}" data-msg-id="${item.msgId}" style="padding: 4px 10px; font-size: 0.76rem; color: #fca5a5;">🗑️ Удалить</button>
            </div>
          </div>
        `
        )
        .join('');

      allMessagesFeed.querySelectorAll('.feed-del-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          store.deleteMessage(btn.dataset.orderId, btn.dataset.msgId);
          renderOrders();
          renderActivityView();
          if (activeOrderId === btn.dataset.orderId) renderActiveChat();
          showToast('Уведомление удалено');
        });
      });

      allMessagesFeed.querySelectorAll('.feed-jump').forEach((el) => {
        el.addEventListener('click', () => {
          activeOrderId = el.dataset.id;
          store.markRead(activeOrderId, 'admin');
          switchTab('chats');
          renderOrders();
          renderActiveChat();
        });
      });
    }
  }

  // =========================================================================
  // Settings Modal
  // =========================================================================
  openSettingsBtn.addEventListener('click', () => {
    const s = store.getSettings();
    aiProviderSelect.value = s.aiProvider || 'builtin';
    aiApiKeyInput.value = s.aiApiKey || '';
    tgUsernameInput.value = s.telegramUsername || 'lolkaa123';
    tgBotTokenInput.value = s.telegramBotToken || '';
    tgChatIdInput.value = s.telegramChatId || '';
    newAdminPass.value = '';
    settingsModal.classList.add('open');
  });

  closeSettingsBtn.addEventListener('click', () => {
    settingsModal.classList.remove('open');
  });

  testTgBtn.addEventListener('click', async () => {
    store.saveSettings({
      telegramBotToken: tgBotTokenInput.value.trim(),
      telegramChatId: tgChatIdInput.value.trim(),
    });
    const ok = await store.sendTelegramNotification('✅ Тестовое уведомление от NEXUS STUDIO! Заказы и сообщения будут приходить сюда.');
    showToast(ok ? '✅ Тест отправлен в Telegram!' : '❌ Ошибка: проверьте Bot Token и Chat ID');
  });

  settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const patch = {
      aiProvider: aiProviderSelect.value,
      aiApiKey: aiApiKeyInput.value.trim(),
      telegramUsername: tgUsernameInput.value.trim() || 'lolkaa123',
      telegramBotToken: tgBotTokenInput.value.trim(),
      telegramChatId: tgChatIdInput.value.trim(),
    };
    if (newAdminPass.value.trim()) {
      patch.adminPass = newAdminPass.value.trim();
    }
    store.saveSettings(patch);
    settingsModal.classList.remove('open');
    showToast('✅ Настройки сохранены');
  });

  // Real-time sync + polling fallback (guarantees all orders & messages arrive)
  let lastOrderCount = store.getOrders().length;
  let lastMsgTotal = store.getOrders().reduce((sum, o) => sum + (o.messages ? o.messages.length : 0), 0);

  function syncAdminState(fromEvent) {
    if (sessionStorage.getItem(store.KEYS.ADMIN_AUTH) !== '1') return;
    const orders = store.getOrders();
    const totalMsgs = orders.reduce((sum, o) => sum + (o.messages ? o.messages.length : 0), 0);
    const totalUnread = orders.reduce((sum, o) => sum + (o.unreadByAdmin || 0), 0);

    document.title = totalUnread > 0 ? `(${totalUnread}) Админ-панель — NEXUS STUDIO` : 'Админ-панель — NEXUS STUDIO';

    if (orders.length > lastOrderCount) {
      showToast('🆕 Пришёл новый заказ от клиента!');
    } else if (totalMsgs > lastMsgTotal && !fromEvent) {
      showToast('💬 Новое сообщение от клиента!');
    }

    if (fromEvent || orders.length !== lastOrderCount || totalMsgs !== lastMsgTotal) {
      lastOrderCount = orders.length;
      lastMsgTotal = totalMsgs;
      renderOrders();
      renderActivityView();
      if (activeOrderId) renderActiveChat();
    }
  }

  store.subscribe((evt) => {
    if (evt.type === 'new_message' && evt.payload?.sender === 'client') {
      if (evt.payload.orderId === activeOrderId) {
        store.markRead(activeOrderId, 'admin');
      } else {
        showToast('💬 Новое сообщение от клиента!');
      }
    }
    syncAdminState(true);
  });

  setInterval(() => syncAdminState(false), 1500);

  checkAuth();
})();
