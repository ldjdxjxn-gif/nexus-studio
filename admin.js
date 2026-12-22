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
  const newAdminPass = document.getElementById('newAdminPass');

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
          <div class="msg-meta">${m.sender === 'admin' ? 'Вы (Админ)' : escapeHtml(order.clientName)} · ${formatTime(m.time)}</div>
        </div>
      `
      )
      .join('');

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
  // Settings Modal
  // =========================================================================
  openSettingsBtn.addEventListener('click', () => {
    const s = store.getSettings();
    aiProviderSelect.value = s.aiProvider || 'builtin';
    aiApiKeyInput.value = s.aiApiKey || '';
    newAdminPass.value = '';
    settingsModal.classList.add('open');
  });

  closeSettingsBtn.addEventListener('click', () => {
    settingsModal.classList.remove('open');
  });

  settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const patch = {
      aiProvider: aiProviderSelect.value,
      aiApiKey: aiApiKeyInput.value.trim(),
    };
    if (newAdminPass.value.trim()) {
      patch.adminPass = newAdminPass.value.trim();
    }
    store.saveSettings(patch);
    settingsModal.classList.remove('open');
    showToast('✅ Настройки сохранены');
  });

  // Real-time sync
  store.subscribe((evt) => {
    if (evt.type === 'new_message' && evt.payload?.sender === 'client') {
      if (evt.payload.orderId === activeOrderId) {
        store.markRead(activeOrderId, 'admin');
      } else {
        showToast('💬 Новое сообщение от клиента!');
      }
    }
    renderOrders();
    if (activeOrderId) renderActiveChat();
  });

  checkAuth();
})();
