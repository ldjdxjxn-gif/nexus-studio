/**
 * Client-Side Application Logic (Calculator, Order Submission, AI Chat, Admin Chat)
 */
(function () {
  const store = window.StudioStore;
  const clientId = store.getOrCreateClientId();

  // Log visitor entry
  store.logVisit({ clientId, action: 'Открыл главную страницу' });

  // Elements
  const siteTypeSelect = document.getElementById('siteType');
  const addonChecks = document.querySelectorAll('.addon-check');
  const summaryPrice = document.getElementById('summaryPrice');
  const summaryList = document.getElementById('summaryList');
  const orderForm = document.getElementById('orderForm');
  const toastEl = document.getElementById('toast');

  // Panels
  const aiPanel = document.getElementById('aiPanel');
  const clientChatPanel = document.getElementById('clientChatPanel');
  const toggleAiBtn = document.getElementById('toggleAiBtn');
  const toggleClientChatBtn = document.getElementById('toggleClientChatBtn');
  const navChatBtn = document.getElementById('navChatBtn');
  const heroAiBtn = document.getElementById('heroAiBtn');
  const summaryAiBtn = document.getElementById('summaryAiBtn');

  // AI Chat
  const aiForm = document.getElementById('aiForm');
  const aiInput = document.getElementById('aiInput');
  const aiMessages = document.getElementById('aiMessages');
  const aiHistory = [];

  // Client <-> Admin Chat
  const clientChatForm = document.getElementById('clientChatForm');
  const clientChatInput = document.getElementById('clientChatInput');
  const clientChatMessages = document.getElementById('clientChatMessages');
  const clientChatOrderBadge = document.getElementById('clientChatOrderBadge');

  function showToast(text) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    setTimeout(() => toastEl.classList.remove('show'), 3600);
  }

  function formatPrice(num) {
    return num.toLocaleString('ru-RU') + ' ₽';
  }

  function formatTime(iso) {
    const d = new Date(iso);
    return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  }

  // =========================================================================
  // Calculator & Plan Selection
  // =========================================================================
  function updateCalculator() {
    const selectedOpt = siteTypeSelect.options[siteTypeSelect.selectedIndex];
    const baseName = selectedOpt.textContent.split(' (')[0];
    const total = 5000;
    const rows = [`<li><span>${baseName}</span><strong>5 000 ₽</strong></li>`];

    addonChecks.forEach((chk) => {
      const chip = chk.closest('.option-chip');
      if (chk.checked) {
        chip.classList.add('selected');
        rows.push(`<li><span>+ ${chk.value}</span><strong>Включено</strong></li>`);
      } else {
        chip.classList.remove('selected');
      }
    });

    summaryPrice.textContent = formatPrice(total);
    summaryList.innerHTML = rows.join('');
    return total;
  }

  siteTypeSelect.addEventListener('change', updateCalculator);
  addonChecks.forEach((c) => c.addEventListener('change', updateCalculator));
  updateCalculator();

  document.querySelectorAll('.select-plan').forEach((btn) => {
    btn.addEventListener('click', () => {
      siteTypeSelect.value = btn.dataset.type;
      updateCalculator();
      document.getElementById('order').scrollIntoView({ behavior: 'smooth' });
      showToast(`Выбран тариф: ${btn.dataset.label}`);
    });
  });

  // =========================================================================
  // Order Form Submission
  // =========================================================================
  orderForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const clientName = document.getElementById('clientName').value.trim();
    const contact = document.getElementById('clientContact').value.trim();
    const deadline = document.getElementById('deadline').value;
    const description = document.getElementById('description').value.trim();

    if (!clientName || !contact) {
      showToast('Пожалуйста, укажите имя и контакт');
      return;
    }

    const selectedOpt = siteTypeSelect.options[siteTypeSelect.selectedIndex];
    const siteType = siteTypeSelect.value;
    const siteTypeLabel = selectedOpt.textContent.split(' (')[0];
    const options = Array.from(addonChecks)
      .filter((c) => c.checked)
      .map((c) => c.value);
    const total = updateCalculator();

    const order = store.createOrder({
      clientId,
      clientName,
      contact,
      siteType,
      siteTypeLabel,
      options,
      budget: formatPrice(total),
      deadline,
      description,
    });

    orderForm.reset();
    updateCalculator();
    store.logVisit({ clientId, action: `Оформил заказ ${order.id} (${clientName})` });
    showToast(`Заявка ${order.id} отправлена создателю!`);
    openPanel(clientChatPanel);
    renderClientChat();
  });

  // =========================================================================
  // Panel Toggles
  // =========================================================================
  function openPanel(panel) {
    aiPanel.classList.remove('open');
    clientChatPanel.classList.remove('open');
    panel.classList.add('open');

    if (panel === clientChatPanel) {
      const myOrder = getMyLatestOrder();
      if (myOrder) {
        store.markRead(myOrder.id, 'client');
        updateUnreadIndicators();
      }
      renderClientChat();
    }
  }

  toggleAiBtn.addEventListener('click', () => {
    if (aiPanel.classList.contains('open')) aiPanel.classList.remove('open');
    else openPanel(aiPanel);
  });

  [heroAiBtn, summaryAiBtn].forEach((btn) => {
    if (btn) btn.addEventListener('click', () => openPanel(aiPanel));
  });

  [toggleClientChatBtn, navChatBtn].forEach((btn) => {
    if (btn) {
      btn.addEventListener('click', () => {
        if (clientChatPanel.classList.contains('open')) clientChatPanel.classList.remove('open');
        else openPanel(clientChatPanel);
      });
    }
  });

  document.querySelectorAll('.chat-close').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.close).classList.remove('open');
    });
  });

  // =========================================================================
  // AI Consultant Chat
  // =========================================================================
  function appendAiMessage(sender, text) {
    const div = document.createElement('div');
    div.className = `msg ${sender === 'user' ? 'user' : 'bot'}`;
    div.innerHTML = escapeHtml(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');
    aiMessages.appendChild(div);
    aiMessages.scrollTop = aiMessages.scrollHeight;
    return div;
  }

  async function sendToAi(text) {
    if (!text.trim()) return;
    appendAiMessage('user', text);
    aiHistory.push({ sender: 'user', text });

    const typing = appendAiMessage('bot', 'Печатает ответ...');
    typing.style.opacity = '0.65';

    await new Promise((r) => setTimeout(r, 350));
    const reply = await window.AIConsultant.ask(text, aiHistory);

    typing.remove();
    appendAiMessage('bot', reply);
    aiHistory.push({ sender: 'bot', text: reply });
  }

  aiForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = aiInput.value.trim();
    if (!text) return;
    aiInput.value = '';
    sendToAi(text);
  });

  document.querySelectorAll('.quick-chip').forEach((chip) => {
    chip.addEventListener('click', () => sendToAi(chip.dataset.q));
  });

  // =========================================================================
  // Client <-> Admin Direct Chat
  // =========================================================================
  function getMyLatestOrder() {
    const orders = store.getOrders();
    return orders.find((o) => o.clientId === clientId) || null;
  }

  function renderClientChat() {
    const order = getMyLatestOrder();
    if (!order) {
      clientChatOrderBadge.textContent = 'Нет активной заявки';
      clientChatMessages.innerHTML = `
        <div class="msg bot">
          Чтобы начать диалог с разработчиком, сначала оформите заявку в разделе <strong>«Заказать сайт»</strong> или просто напишите сообщение ниже — мы создадим быстрый чат!
        </div>
      `;
      return;
    }

    const statusMap = {
      new: 'Новая заявка',
      discussing: 'Обсуждение',
      in_progress: 'В разработке',
      done: 'Готово',
    };
    clientChatOrderBadge.textContent = `${order.id} · ${statusMap[order.status] || 'Активен'}`;

    clientChatMessages.innerHTML = order.messages
      .map(
        (m) => `
        <div class="msg ${m.sender === 'client' ? 'client' : 'admin'}">
          <div>${escapeHtml(m.text).replace(/\n/g, '<br>')}</div>
          <div class="msg-meta">${m.sender === 'client' ? 'Вы' : 'Мастер'} · ${formatTime(m.time)}</div>
        </div>
      `
      )
      .join('');
    clientChatMessages.scrollTop = clientChatMessages.scrollHeight;
  }

  clientChatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = clientChatInput.value.trim();
    if (!text) return;
    clientChatInput.value = '';

    let order = getMyLatestOrder();
    if (!order) {
      order = store.createOrder({
        clientId,
        clientName: 'Гость сайта',
        contact: 'Чат на сайте',
        siteType: 'landing',
        siteTypeLabel: 'Консультация / Заказ',
        options: [],
        budget: '5 000 ₽',
        deadline: 'Обсуждается',
        description: text,
      });
    } else {
      store.addMessage(order.id, 'client', text);
    }
    store.logVisit({ clientId, action: `Написал сообщение: "${text.slice(0, 40)}"` });
    renderClientChat();
  });

  function updateUnreadIndicators() {
    const order = getMyLatestOrder();
    const hasUnread = order && order.unreadByClient > 0;
    toggleClientChatBtn.classList.toggle('active', !!hasUnread);
    navChatBtn.classList.toggle('active', !!hasUnread);
  }

  // Admin "Enter as Client" mode indicator
  if (window.location.search.includes('as_client=1')) {
    showToast('👤 Вы зашли на сайт как клиент');
    const backBtn = document.createElement('a');
    backBtn.href = 'admin.html';
    backBtn.className = 'btn btn-secondary btn-sm';
    backBtn.textContent = '🔐 Вернуться в админ-панель';
    backBtn.style.cssText = 'position:fixed; bottom:24px; left:24px; z-index:900;';
    document.body.appendChild(backBtn);
  }

  let lastClientMsgCount = (() => {
    const o = getMyLatestOrder();
    return o && o.messages ? o.messages.length : 0;
  })();

  function syncClientState(fromEvent) {
    const order = getMyLatestOrder();
    const count = order && order.messages ? order.messages.length : 0;
    if (fromEvent || count !== lastClientMsgCount) {
      if (count > lastClientMsgCount && !clientChatPanel.classList.contains('open')) {
        showToast('💬 Новое сообщение от администратора!');
      }
      lastClientMsgCount = count;
      renderClientChat();
      updateUnreadIndicators();
    }
  }

  store.subscribe((evt) => {
    if (evt.type === 'new_message' && evt.payload?.sender === 'admin') {
      if (clientChatPanel.classList.contains('open')) {
        const order = getMyLatestOrder();
        if (order) store.markRead(order.id, 'client');
      } else {
        showToast('💬 Новое сообщение от разработчика!');
      }
    }
    syncClientState(true);
  });

  setInterval(() => syncClientState(false), 1500);

  renderClientChat();
  updateUnreadIndicators();

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
})();
