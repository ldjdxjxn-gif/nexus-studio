/**
 * AI Consultant Engine
 * Works out-of-the-box with smart studio knowledge base,
 * and seamlessly upgrades to Gemini / OpenAI API if configured in Admin Settings.
 */
window.AIConsultant = (function () {
  const SYSTEM_PROMPT = `Ты — дружелюбный, экспертный ИИ-консультант веб-студии NEXUS STUDIO.
Твоя задача: помочь клиенту выбрать тип сайта, рассчитать примерную стоимость и сроки, объяснить этапы разработки и подвести к оформлению заявки.
Тарифы студии:
- Лендинг (Landing Page): от 15 000 ₽, срок 5-7 дней. Подходит для запуска продукта, рекламы, услуг.
- Корпоративный сайт: от 35 000 ₽, срок 10-14 дней. Несколько страниц, каталог услуг, формы, блог.
- Интернет-магазин: от 60 000 ₽, срок 14-21 день. Корзина, фильтры, оплата, личный кабинет, админка.
- Веб-сервис / SaaS / Портал: от 95 000 ₽, срок от 21 дня. Индивидуальная архитектура, API, базы данных.
Дополнительные опции:
- ИИ-консультант (нейросеть на сайт): +12 000 ₽
- Продвинутые 3D/Canvas анимации: +8 000 ₽
- Приватная админ-панель с чатом: +10 000 ₽
- SEO-оптимизация и аналитика: +6 000 ₽
Отвечай кратко, по делу, на русском языке, структурированно и вежливо.`;

  async function ask(userText, history = []) {
    const settings = window.StudioStore ? window.StudioStore.getSettings() : {};

    if (settings.aiProvider === 'openai' && settings.aiApiKey) {
      try {
        return await callOpenAI(settings.aiApiKey, userText, history);
      } catch (err) {
        console.warn('OpenAI fallback to builtin:', err);
      }
    }

    if (settings.aiProvider === 'gemini' && settings.aiApiKey) {
      try {
        return await callGemini(settings.aiApiKey, userText, history);
      } catch (err) {
        console.warn('Gemini fallback to builtin:', err);
      }
    }

    return builtinReply(userText);
  }

  async function callOpenAI(apiKey, userText, history) {
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...history.slice(-6).map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text,
      })),
      { role: 'user', content: userText },
    ];

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages,
        temperature: 0.7,
      }),
    });
    if (!res.ok) throw new Error('OpenAI HTTP ' + res.status);
    const data = await res.json();
    return data.choices[0].message.content.trim();
  }

  async function callGemini(apiKey, userText, history) {
    const contents = [
      ...history.slice(-6).map((m) => ({
        role: m.sender === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }],
      })),
      { role: 'user', parts: [{ text: userText }] },
    ];

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents,
        }),
      }
    );
    if (!res.ok) throw new Error('Gemini HTTP ' + res.status);
    const data = await res.json();
    return data.candidates[0].content.parts[0].text.trim();
  }

  function builtinReply(raw) {
    const q = raw.toLowerCase();

    if (/привет|здравств|хай|добрый/.test(q)) {
      return 'Привет! 👋 Я ИИ-консультант NEXUS STUDIO. Помогу подобрать формат сайта, рассчитать бюджет и сроки. Расскажите, для какого бизнеса или задачи вам нужен сайт?';
    }

    if (/цен|стои|сколько|прайс|бюджет|денег/.test(q)) {
      return (
        'Вот наши базовые тарифы:\n' +
        '• **Лендинг** — от 15 000 ₽ (5–7 дней)\n' +
        '• **Корпоративный сайт** — от 35 000 ₽ (10–14 дней)\n' +
        '• **Интернет-магазин** — от 60 000 ₽ (14–21 день)\n' +
        '• **Веб-сервис / SaaS** — от 95 000 ₽ (от 21 дня)\n\n' +
        'Точную сумму можно сразу посчитать в калькуляторе ниже на странице. Какой вариант вам ближе?'
      );
    }

    if (/срок|быстро|когда|долго|дней/.test(q)) {
      return 'По срокам обычно так:\n• Лендинг делаем за 5–7 дней.\n• Корпоративный сайт — 10–14 дней.\n• Интернет-магазин или сервис с админкой — 2–4 недели.\nЕсли нужно срочно, можем обсудить ускоренный запуск в чате с разработчиком!';
    }

    if (/лендинг|одностранич|реклам/.test(q)) {
      return 'Лендинг — отличный выбор для быстрого старта, запуска рекламы или презентации одной услуги/продукта. Стоимость от 15 000 ₽, включает уникальный дизайн, анимации, форму заявки и адаптив под телефоны. Нажмите «Выбрать» на карточке «Лендинг», чтобы сразу заполнить заявку!';
    }

    if (/магазин|товар|корзин|продаж|каталог/.test(q)) {
      return 'Для продаж товаров лучше всего подойдёт Интернет-магазин (от 60 000 ₽). Мы сделаем удобный каталог с фильтрами, корзину, онлайн-оплату, уведомления о заказах и админ-панель для управления товарами и общения с покупателями.';
    }

    if (/нейросет|ии|бот|ai|чат/.test(q)) {
      return 'Мы можем встроить ИИ-консультанта прямо на ваш будущий сайт (как этот чат!). Он будет 24/7 отвечать клиентам, помогать с выбором и собирать заявки. Опция стоит +12 000 ₽ — её можно отметить в форме заказа ниже.';
    }

    if (/анимац|фон|красиво|дизайн/.test(q)) {
      return 'Мы специализируемся на современном дизайне с эффектом стекла (glassmorphism), интерактивным Canvas-фоном с частицами и плавными микро-анимациями — примерно как на этом сайте! Можно выбрать опцию «Анимации Pro» в калькуляторе.';
    }

    if (/этап|как проходит|работаете|оплат|договор/.test(q)) {
      return (
        'Работа проходит в 4 простых этапа:\n' +
        '1. Вы оставляете заявку на сайте.\n' +
        '2. Мы обсуждаем детали в личном чате здесь или в Telegram.\n' +
        '3. Делаем дизайн-концепт и показываем вам прототип.\n' +
        '4. Верстаем, подключаем админку/ИИ, тестируем и передаём готовый проект.'
      );
    }

    if (/админ|управлять|клиент/.test(q)) {
      return 'Да, мы разрабатываем удобные приватные админ-панели с авторизацией: вы сможете видеть все заказы, менять их статусы и переписываться с клиентами в реальном времени прямо на сайте.';
    }

    if (/заказ|оформить|хочу сайт|связаться/.test(q)) {
      return 'Супер! Прокрутите страницу к разделу **«Заказать сайт»**, выберите нужный тип и опции, и отправьте заявку. Сразу после этого откроется ваш личный чат с разработчиком!';
    }

    return 'Отличный вопрос! Для точной рекомендации расскажите чуть подробнее: что именно вы хотите продавать или презентовать на сайте (услуги, товары, портфолио, сервис)? Я сразу подскажу оптимальный формат, бюджет и сроки.';
  }

  return { ask };
})();
