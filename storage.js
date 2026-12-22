/**
 * Shared Data & Real-Time Sync Layer (localStorage + BroadcastChannel)
 * Keeps client orders, direct chats, and admin settings synced across tabs.
 */
window.StudioStore = (function () {
  const KEYS = {
    ORDERS: 'nexus_studio_orders_v1',
    CLIENT_ID: 'nexus_studio_client_id_v1',
    SETTINGS: 'nexus_studio_settings_v2',
    ADMIN_AUTH: 'nexus_studio_admin_session_v1',
  };

  const channel = typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('nexus_studio_sync')
    : null;

  const defaultSettings = {
    adminLogin: 'lolka123',
    adminPass: '@kompo682',
    aiProvider: 'builtin', // 'builtin' | 'openai' | 'gemini'
    aiApiKey: '',
    studioName: 'NEXUS STUDIO',
  };

  function getSettings() {
    try {
      const raw = localStorage.getItem(KEYS.SETTINGS);
      return raw ? { ...defaultSettings, ...JSON.parse(raw) } : { ...defaultSettings };
    } catch {
      return { ...defaultSettings };
    }
  }

  function saveSettings(next) {
    const merged = { ...getSettings(), ...next };
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(merged));
    notify('settings_updated', merged);
    return merged;
  }

  function getOrders() {
    try {
      const raw = localStorage.getItem(KEYS.ORDERS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveOrders(orders) {
    localStorage.setItem(KEYS.ORDERS, JSON.stringify(orders));
    notify('orders_updated', { count: orders.length });
  }

  function getOrCreateClientId() {
    let id = localStorage.getItem(KEYS.CLIENT_ID);
    if (!id) {
      id = 'cli_' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem(KEYS.CLIENT_ID, id);
    }
    return id;
  }

  function createOrder(orderData) {
    const orders = getOrders();
    const clientId = orderData.clientId || getOrCreateClientId();
    const now = new Date().toISOString();

    const newOrder = {
      id: 'ORD-' + Date.now().toString().slice(-5),
      clientId,
      clientName: orderData.clientName,
      contact: orderData.contact,
      siteType: orderData.siteType,
      siteTypeLabel: orderData.siteTypeLabel,
      options: orderData.options || [],
      budget: orderData.budget,
      deadline: orderData.deadline,
      description: orderData.description,
      status: 'new', // new | discussing | in_progress | done
      createdAt: now,
      unreadByAdmin: 1,
      unreadByClient: 0,
      messages: [
        {
          id: 'msg_' + Date.now(),
          sender: 'client',
          text: `Новая заявка: ${orderData.siteTypeLabel} (${orderData.budget}).\nКомментарий: ${orderData.description || 'Без дополнительного описания'}`,
          time: now,
        },
        {
          id: 'msg_' + (Date.now() + 1),
          sender: 'admin',
          text: `Здравствуйте, ${orderData.clientName}! Заявка принята. Я изучу детали и отвечу вам здесь в ближайшее время. Можете задать любые вопросы прямо в этот чат!`,
          time: now,
        },
      ],
    };

    orders.unshift(newOrder);
    saveOrders(orders);
    return newOrder;
  }

  function addMessage(orderId, sender, text) {
    const orders = getOrders();
    const order = orders.find((o) => o.id === orderId);
    if (!order) return null;

    const msg = {
      id: 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      sender, // 'client' | 'admin'
      text,
      time: new Date().toISOString(),
    };

    order.messages.push(msg);
    if (sender === 'client') {
      order.unreadByAdmin = (order.unreadByAdmin || 0) + 1;
    } else {
      order.unreadByClient = (order.unreadByClient || 0) + 1;
    }

    saveOrders(orders);
    notify('new_message', { orderId, sender, msg });
    return order;
  }

  function markRead(orderId, role) {
    const orders = getOrders();
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    if (role === 'admin') order.unreadByAdmin = 0;
    if (role === 'client') order.unreadByClient = 0;
    saveOrders(orders);
  }

  function updateOrderStatus(orderId, status) {
    const orders = getOrders();
    const order = orders.find((o) => o.id === orderId);
    if (!order) return null;
    order.status = status;
    saveOrders(orders);
    return order;
  }

  function deleteOrder(orderId) {
    const orders = getOrders().filter((o) => o.id !== orderId);
    saveOrders(orders);
  }

  function createDemoOrder() {
    return createOrder({
      clientId: 'demo_' + Math.random().toString(36).slice(2, 6),
      clientName: 'Алексей Смирнов',
      contact: '@alex_smirnov',
      siteType: 'shop',
      siteTypeLabel: 'Интернет-магазин',
      options: ['ИИ-консультант', 'Админ-панель', 'Анимации Pro'],
      budget: '78 000 ₽',
      deadline: '14–21 день',
      description: 'Нужен современный магазин кроссовок с красивыми анимациями и ИИ-помощником по подбору размера.',
    });
  }

  function notify(type, payload) {
    if (channel) {
      channel.postMessage({ type, payload, ts: Date.now() });
    }
  }

  function subscribe(callback) {
    if (channel) {
      channel.addEventListener('message', (e) => callback(e.data));
    }
    window.addEventListener('storage', (e) => {
      if (Object.values(KEYS).includes(e.key)) {
        callback({ type: 'storage_sync', key: e.key });
      }
    });
  }

  return {
    KEYS,
    getSettings,
    saveSettings,
    getOrders,
    getOrCreateClientId,
    createOrder,
    addMessage,
    markRead,
    updateOrderStatus,
    deleteOrder,
    createDemoOrder,
    subscribe,
  };
})();
