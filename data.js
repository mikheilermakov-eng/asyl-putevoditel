/* Контент приложения. Все тексты статичны, хранятся локально и не загружаются из сети. */
window.PUTEVODITEL = {
  version: '0.7.0',

  situations: [
    /* 1. ПРИШЛО ПИСЬМО */
    {
      id: 'letter',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="5.5" width="18" height="13" rx="2.6"/><path d="m3.9 7.6 7.2 5.1a1.6 1.6 0 0 0 1.8 0l7.2-5.1"/></svg>',
      title: 'Пришло письмо',
      short: 'Как понять, что это, и не пропустить срок',
      meaning: [
        'Вам пришло письмо от немецкого ведомства: например, от BAMF (ведомство по делам беженцев), Ausländerbehörde (ведомство по делам иностранцев), Sozialamt (социальное ведомство) или суда. Это может быть решение (Bescheid), запрос документов или уведомление.',
        'У многих таких писем есть короткий срок: если не ответить вовремя, можно потерять право на возражение или на суд. Поэтому письмо нельзя откладывать «на потом».'
      ],
      steps: [
        'Сохраните конверт. Дата вручения (Zustellung) обычно указана на конверте или в письме. Жёлтый конверт часто значит, что письмо вручено официально (например, от BAMF или суда).',
        'Проверьте, от кого письмо и кому оно адресовано. Если оно не вам — ничего не подписывайте и скажите об этом в Beratung.',
        'Найдите раздел Rechtsbehelfsbelehrung («разъяснение о средствах правовой защиты»). Там написано, как и в какой срок можно обжаловать это письмо.',
        'Сфотографируйте письмо и конверт целиком, чтобы ничего не потерять.',
        'Не подписывайте и не отправляйте ничего, чего не понимаете. Не платите денег по письму, пока его не проверил консультант.',
        'Посчитайте срок в калькуляторе и как можно раньше идите в независимую Beratung или к адвокату. Возьмите с собой письмо, конверт и документы.',
        'Если письмо об отказе или о депортации (Abschiebung) — это срочно: идите в Beratung или к адвокату в тот же день, не ждите конца срока.'
      ],
      deadlines: [
        {
          uncertain: true,
          title: 'Единого срока для всех писем нет',
          text: 'Срок зависит от того, какое это письмо. Он написан в разделе Rechtsbehelfsbelehrung. Если раздела нет или он непонятен — срочно покажите письмо консультанту.'
        },
        {
          title: 'Если это отказ (Ablehnung)',
          text: 'Иск — 2 недели после вручения, доказательства — 1 месяц после вручения (§ 74 AsylG). При явно необоснованном отказе срочная защита (Eilantrag) — 1 неделя (§ 36 AsylG, § 80 Abs. 5 VwGO).',
          law: 'Подробнее — в карточке «Пришёл отказ».'
        },
        {
          title: 'Если это решение по выплатам (AsylbLG)',
          text: 'Возражение (Widerspruch) обычно подают в течение 1 месяца. Точный срок — в вашем письме.'
        }
      ],
      contacts: [
        { name: 'Независимая Beratung (консультация)', text: 'Центры помощи беженцам (Asylberatung, Migrationsberatung): Caritas, Diakonie, AWO и местные инициативы. Спросите в общежитии или поищите «Asylberatung + ваш город».' },
        { name: 'Адвокат по миграционному праву', text: 'Fachanwalt für Migrationsrecht. Спросите в Beratung, к кому обратиться, и уточните стоимость консультации заранее.' },
        { name: 'Ausländerbehörde', text: 'Только по вопросам вашего статуса и документов. Обжаловать отказ BAMF там не помогут — для этого нужны Beratung, адвокат и суд.' }
      ],
      phrases: [
        { de: 'Ich habe ein Schreiben bekommen und verstehe es nicht. Können Sie mir bitte helfen?', ru: 'Я получил(а) письмо и не понимаю его. Можете мне помочь?' },
        { de: 'Was muss ich bis wann tun?', ru: 'Что и до какого срока мне нужно сделать?' },
        { de: 'Ich möchte einen Termin bei der Beratungsstelle.', ru: 'Я хочу записаться на консультацию.' },
        { de: 'Wann wurde das Schreiben zugestellt?', ru: 'Когда это письмо было вручено?' },
        { de: 'Bitte geben Sie mir eine Kopie des Schreibens.', ru: 'Пожалуйста, дайте мне копию письма.' }
      ],
      terms: [
        { de: 'Bescheid', ru: 'официальное решение ведомства (письмо-решение)' },
        { de: 'Rechtsbehelfsbelehrung', ru: 'разъяснение в письме: как и в какой срок его можно обжаловать' },
        { de: 'Zustellung', ru: 'официальное вручение письма (дата вручения)' },
        { de: 'Frist', ru: 'срок' },
        { de: 'Widerspruch', ru: 'возражение на решение ведомства' },
        { de: 'Klage', ru: 'иск в суд' },
        { de: 'Abschiebung', ru: 'депортация, принудительное выдворение' },
        { de: 'Beratung', ru: 'консультация, консультационный центр' }
      ]
    },

    /* 2. ПРИШЁЛ ОТКАЗ */
    {
      id: 'refusal',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5" y="3.5" width="14" height="17" rx="2.6"/><path d="M9 8.5h6"/><path d="M12 11.6v3.2"/><circle cx="12" cy="17.4" r="0.9" fill="currentColor" stroke="none"/></svg>',
      title: 'Пришёл отказ',
      short: 'Иск за 2 недели: что делать по шагам',
      urgent: 'Если в письме отказ (Ablehnung) или речь о депортации (Abschiebung), не ждите: в тот же день обратитесь в независимую Beratung или к адвокату по миграционному праву. В Ausländerbehörde обжаловать отказ не помогут.',
      meaning: [
        'BAMF (Bundesamt für Migration und Flüchtlinge) прислало решение (Bescheid) с отказом (Ablehnung). Такое решение обычно приходит в жёлтом конверте.',
        'Отказ можно обжаловать в административном суде (Verwaltungsgericht). Для этого есть очень короткие сроки, поэтому действовать нужно сразу.'
      ],
      steps: [
        'Найдите на жёлтом конверте или в письме дату вручения (Zustellung). Сроки считаются от неё, а не от даты, которая стоит в самом решении.',
        'Прочитайте раздел Rechtsbehelfsbelehrung. Там указано, какой срок и куда подавать.',
        'В тот же день (или самое позднее на следующий) идите в независимую Beratung для беженцев или к адвокату по миграционному праву. Возьмите письмо, конверт, паспорт и Ankunftsnachweis.',
        'Не идите с обжалованием отказа в Ausländerbehörde: там не рассматривают жалобы на решение BAMF. Нужны Beratung, адвокат и Verwaltungsgericht.',
        'Вместе с консультантом или адвокатом подготовьте иск (Klage) в Verwaltungsgericht. Не отправляйте иск сами, если не уверены в форме и сроке.',
        'Если в письме сказано, что отказ «явно необоснованный» (offensichtlich unbegründet), нужна срочная защита (Eilantrag) — срок всего 1 неделя.',
        'Доказательства и основания для суда нужно сообщить в течение 1 месяца после вручения. Собирайте документы и передавайте их консультанту или адвокату.'
      ],
      deadlines: [
        { title: 'Иск в Verwaltungsgericht — 2 недели после вручения', text: 'Срок начинает идти со дня после вручения. Точная дата — в Rechtsbehelfsbelehrung.', law: '§ 74 AsylG' },
        { title: 'Доказательства — 1 месяц после вручения', text: 'Это отдельный срок, он тоже считается от даты вручения решения. Успейте передать факты и документы, на которые опирается иск.', law: '§ 74 AsylG' },
        { title: 'Срочная защита (Eilantrag) — 1 неделя', text: 'Если в решении отказ назван явно необоснованным (offensichtlich unbegründet). Не откладывайте: срок очень короткий.', law: '§ 36 AsylG, § 80 Abs. 5 VwGO' },
        { uncertain: true, title: 'Всегда проверяйте своё письмо', text: 'Сроки и их начало указаны в Rechtsbehelfsbelehrung. Если сомневаетесь — считайте по самому короткому сроку и сразу идите в Beratung или к адвокату.' }
      ],
      contacts: [
        { name: 'Независимая Beratung для беженцев', text: 'Asylberatung, Migrationsberatung: Caritas, Diakonie, AWO и местные инициативы. Сразу спросите, бесплатна ли консультация.' },
        { name: 'Адвокат по миграционному праву', text: 'Fachanwalt für Migrationsrecht. Попросите Beratung порекомендовать адвоката и заранее спросите о стоимости.' },
        { name: 'Verwaltungsgericht (административный суд)', text: 'Сюда подают иск на решение BAMF. Адрес суда указан в Rechtsbehelfsbelehrung. Подавать иск лучше вместе с адвокатом или Beratung.' },
        { name: 'Не Ausländerbehörde', text: 'Ausländerbehörde занимается вашим пребыванием и документами, но не обжалованием отказа. За защитой от отказа идите в Beratung или к адвокату.' }
      ],
      phrases: [
        { de: 'Ich habe einen Ablehnungsbescheid bekommen. Ich brauche dringend Hilfe.', ru: 'Я получил(а) отказ. Мне срочно нужна помощь.' },
        { de: 'Ist mein Bescheid offensichtlich unbegründet? Brauche ich einen Eilantrag?', ru: 'Мой отказ «явно необоснованный»? Мне нужен срочный Eilantrag?' },
        { de: 'Ich möchte Klage beim Verwaltungsgericht einlegen. Können Sie mir dabei helfen?', ru: 'Я хочу подать иск в административный суд. Можете мне с этим помочь?' },
        { de: 'Wann wurde der Bescheid zugestellt? Welche Frist gilt für mich?', ru: 'Когда было вручено решение? Какой срок действует в моём случае?' },
        { de: 'Ich brauche einen Termin bei einer Beratungsstelle oder bei einem Anwalt.', ru: 'Мне нужна запись на консультацию к консультанту или адвокату.' }
      ],
      terms: [
        { de: 'Ablehnung', ru: 'отказ' },
        { de: 'offensichtlich unbegründet', ru: 'явно необоснованный (вид отказа с коротким сроком)' },
        { de: 'Verwaltungsgericht', ru: 'административный суд' },
        { de: 'Klage', ru: 'иск в суд' },
        { de: 'Eilantrag', ru: 'срочное заявление в суд о временной защите' },
        { de: 'Rechtsbehelfsbelehrung', ru: 'разъяснение в письме: как и в какой срок обжаловать' },
        { de: 'Zustellung', ru: 'официальное вручение письма (дата вручения)' },
        { de: 'Abschiebung', ru: 'депортация, принудительное выдворение' },
        { de: 'Beratung', ru: 'консультация, консультационный центр' }
      ]
    },

    /* 3. НУЖЕН ВРАЧ */
    {
      id: 'doctor',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
      title: 'Нужен врач',
      short: 'Лечение по AsylbLG и куда обращаться',
      meaning: [
        'Если вы заболели или вам нужен врач, важно знать, какое лечение оплачивается в первые 36 месяцев по AsylbLG.',
        'По § 4 AsylbLG в первые 36 месяцев лечение ограничено острыми заболеваниями и болью. Всё остальное можно запросить через Sozialamt по § 6 AsylbLG — ведомство решает, оплатят ли лечение.'
      ],
      steps: [
        'Если есть сильная боль, несчастный случай, трудно дышать, высокая температура или угроза жизни — звоните 112 или сразу идите в Notaufnahme (приёмное отделение больницы).',
        'Если стало плохо, но жизни ничего не угрожает, — позвоните 116117 (дежурный врач, ärztlicher Bereitschaftsdienst) или запишитесь к врачу (Hausarzt).',
        'Возьмите с собой паспорт или Ankunftsnachweis, письма и документы, которые у вас есть.',
        'Объясните врачу, что именно болит и как давно. Можно показать фразы из этой карточки.',
        'Если лечение не относится к острым заболеваниям и боли (например, плановое или длительное лечение), идите в Sozialamt и попросите Behandlungsschein по § 6 AsylbLG. Sozialamt решает, будет ли лечение оплачено.',
        'Если вам отказали, решение непонятно или лечение нужно срочно, а врач не принимает — обратитесь в Beratung или в Sozialamt.',
        'После первых 36 месяцев правила могут быть другими — уточните в Beratung или в Sozialamt, что действует в вашем случае.'
      ],
      deadlines: [
        { title: 'Первые 36 месяцев', text: 'В этот период лечение по AsylbLG ограничено острыми заболеваниями и болью (§ 4 AsylbLG). Остальное — через Sozialamt по § 6 AsylbLG.', law: '§ 4, § 6 AsylbLG' },
        { title: 'В острых случаях сроков нет', text: 'При угрозе жизни и сильной боли помощь нужна немедленно: 112 или Notaufnahme. Не ждите разрешения от ведомства.' }
      ],
      contacts: [
        { name: '112', text: 'Скорая помощь и пожарные — при угрозе жизни, сильной боли, несчастном случае.' },
        { name: '116117', text: 'Дежурный врач (ärztlicher Bereitschaftsdienst) — если плохо, но жизни ничего не угрожает.' },
        { name: 'Hausarzt / Notaufnahme', text: 'Hausarzt — семейный врач в обычные часы приёма. Notaufnahme — приёмное отделение больницы для острых случаев.' },
        { name: 'Sozialamt', text: 'Сюда обращаются за Behandlungsschein по § 6 AsylbLG, если лечение не относится к острым заболеваниям и боли.' },
        { name: 'Beratung', text: 'Помогут разобраться, что делать, если ведомство отказало или ситуация непонятная.' }
      ],
      phrases: [
        { de: 'Ich habe starke Schmerzen.', ru: 'У меня сильная боль.' },
        { de: 'Ich bin krank und brauche einen Arzttermin.', ru: 'Я заболел(а), и мне нужен приём врача.' },
        { de: 'Ich habe einen Ankunftsnachweis. Welche Behandlung wird übernommen?', ru: 'У меня есть Ankunftsnachweis. Какое лечение оплачивается?' },
        { de: 'Ich brauche einen Behandlungsschein nach § 6 AsylbLG.', ru: 'Мне нужен Behandlungsschein по § 6 AsylbLG.' },
        { de: 'Die Behandlung ist dringend. Bitte helfen Sie mir.', ru: 'Лечение срочное. Пожалуйста, помогите мне.' },
        { de: 'Wo bekomme ich einen Dolmetscher?', ru: 'Где мне найти переводчика?' }
      ],
      terms: [
        { de: 'AsylbLG', ru: 'закон о выплатах и помощи просителям убежища' },
        { de: 'akute Erkrankung', ru: 'острое заболевание' },
        { de: 'Schmerzen', ru: 'боль' },
        { de: 'Behandlungsschein', ru: 'документ от Sozialamt, по которому оплачивается лечение' },
        { de: 'Sozialamt', ru: 'социальное ведомство' },
        { de: 'Notaufnahme', ru: 'приёмное отделение больницы (неотложная помощь)' },
        { de: 'Hausarzt', ru: 'семейный врач' },
        { de: 'ärztlicher Bereitschaftsdienst (116117)', ru: 'дежурный врач вне часов приёма' },
        { de: 'Ankunftsnachweis', ru: 'документ, который выдают после регистрации заявления' }
      ]
    },

    /* 4. ХОЧУ РАБОТАТЬ */
    {
      id: 'work',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="7.2" width="18" height="12.3" rx="2.6"/><path d="M9 7.2V5.8A1.8 1.8 0 0 1 10.8 4h2.4A1.8 1.8 0 0 1 15 5.8v1.4"/><path d="M3.4 11.5h17.2"/><path d="M10.4 11.5v2.2h3.2v-2.2"/></svg>',
      title: 'Хочу работать',
      short: 'Когда можно и как получить разрешение',
      meaning: [
        'Во время процедуры Asyl работать можно не всегда. Главное правило: в приёмном центре (Aufnahmeeinrichtung) работать запрещено.',
        'Исключение: Ausländerbehörde может разрешить работу после 3 месяцев с даты регистрации вашего заявления, если процедура ещё не завершена и Bundesagentur für Arbeit согласилась или её согласие не требуется. Основание: § 61 AsylG.',
        'Если за ваше заявление отвечает другая страна ЕС или защита уже дана в другой стране ЕС, разрешение на работу можно получить только после 6 месяцев с даты регистрации заявления. Основание: § 61 AsylG.'
      ],
      steps: [
        'Не начинайте работу, пока у вас нет разрешения. Слова работодателя или знакомых «можно» — это ещё не разрешение.',
        'Проверьте, не обязаны ли вы жить в приёмном центре (Aufnahmeeinrichtung): там работать запрещено.',
        'Возьмите паспорт, Ankunftsnachweis и документы о регистрации заявления (Asylantrag).',
        'Обратитесь в Ausländerbehörde и спросите, может ли вам разрешить работу по § 61 AsylG после 3 месяцев с регистрации заявления. Возьмите с собой фразы из этой карточки.',
        'Если есть сомнения или отказ — обратитесь в независимую Beratung для беженцев. Там подскажут, что делать дальше.',
        'Просите разрешение письменно (schriftlich) и сохраняйте все документы.',
        'Помните: если за ваше заявление отвечает другая страна ЕС или защита уже дана в другой стране ЕС, разрешение на работу можно получить только после 6 месяцев с регистрации заявления. Проверьте, какой случай ваш.'
      ],
      deadlines: [
        { title: '3 месяца с регистрации заявления', text: 'После этого срока Ausländerbehörde может разрешить работу, если процедура ещё не завершена и Bundesagentur für Arbeit согласилась или её согласие не требуется.', law: '§ 61 AsylG' },
        { title: '6 месяцев с регистрации заявления', text: 'Только после этого срока можно получить разрешение на работу, если за ваше заявление отвечает другая страна ЕС или защита уже дана в другой стране ЕС.', law: '§ 61 AsylG' },
        { title: 'В приёмном центре — запрет', text: 'В Aufnahmeeinrichtung работать запрещено. Возможное исключение — разрешение Ausländerbehörde: узнайте в Ausländerbehörde или в Beratung, действует ли оно в вашем случае.', law: '§ 61 AsylG' }
      ],
      contacts: [
        { name: 'Ausländerbehörde', text: 'Выдаёт разрешение на работу по § 61 AsylG. Возьмите паспорт, Ankunftsnachweis и документы о заявлении. Согласие Bundesagentur für Arbeit запрашивает сама Ausländerbehörde — человеку отдельно туда обращаться не нужно.' },
        { name: 'Независимая Beratung', text: 'Asylberatung, Migrationsberatung. Помогут понять, можно ли вам работать, и проверить документы.' }
      ],
      phrases: [
        { de: 'Ich habe meinen Asylantrag am [Datum] registriert bekommen. Ab wann darf ich arbeiten?', ru: 'Моё заявление на убежище зарегистрировали [дата]. С какого момента мне можно работать?' },
        { de: 'Ich möchte nach § 61 AsylG eine Erlaubnis zur Arbeit beantragen.', ru: 'Я хочу подать заявление на разрешение работать по § 61 AsylG.' },
        { de: 'Braucht die Bundesagentur für Arbeit dafür eine Zustimmung?', ru: 'Нужно ли для этого согласие Bundesagentur für Arbeit?' },
        { de: 'Bitte geben Sie mir das Ergebnis schriftlich.', ru: 'Пожалуйста, дайте мне результат письменно.' },
        { de: 'Ich wohne in einer Aufnahmeeinrichtung. Darf ich in meinem Fall arbeiten?', ru: 'Я живу в приёмном центре. Можно ли мне работать в моём случае?' }
      ],
      terms: [
        { de: 'Aufnahmeeinrichtung', ru: 'приёмный центр для просителей убежища' },
        { de: 'Ausländerbehörde', ru: 'ведомство по делам иностранцев' },
        { de: 'Asylantrag', ru: 'заявление о предоставлении убежища' },
        { de: 'Aufenthaltsgestattung', ru: 'документ о праве находиться в Германии во время процедуры Asyl' },
        { de: 'Bundesagentur für Arbeit', ru: 'федеральное агентство по труду' },
        { de: 'Erlaubnis', ru: 'разрешение' },
        { de: 'Zustimmung', ru: 'согласие' },
        { de: 'schriftlich', ru: 'письменно' }
      ]
    },

    /* 5. НЕ ПЛАТЯТ ВЫПЛАТЫ */
    {
      id: 'payments',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6.5A2.5 2.5 0 0 1 4 16.5v-9Z"/><path d="M4 8.5h13.5"/><circle cx="16.2" cy="13.5" r="1.1" fill="currentColor" stroke="none"/></svg>',
      title: 'Не платят выплаты',
      short: 'Что проверить и как возразить',
      meaning: [
        'Пока идёт процедура Asyl, выплаты обычно идут по AsylbLG (закон о выплатах просителям убежища). Ведомство, которое их назначает, — Sozialamt.',
        'Если выплаты не пришли, пришли меньше или Sozialamt прислал решение (Bescheid), с которым вы не согласны, его можно обжаловать — подать возражение (Widerspruch).',
        'Суммы выплат меняются, поэтому в приложении мы их не называем. Смотрите суммы в своих документах и уточняйте в Sozialamt или в Beratung.'
      ],
      steps: [
        'Прочитайте Bescheid: от кого письмо, за какой период, что изменилось и почему.',
        'Найдите Rechtsbehelfsbelehrung — там написано, куда и в какой срок подавать возражение (Widerspruch).',
        'Обычно срок на возражение — 1 месяц. Точный срок смотрите в своём письме и посчитайте его в калькуляторе.',
        'Напишите Widerspruch письменно в Sozialamt: ваше имя, адрес, дата, номер дела (Aktenzeichen), что вы обжалуете, дата и подпись. Образец можно попросить в Beratung.',
        'Приложите копию Bescheid. Оставьте себе копию возражения и подтверждение отправки: отправьте заказным письмом (Einschreiben) или сдайте лично и попросите отметку о получении.',
        'Если выплаты не пришли без письма-решения, сходите в Sozialamt и спросите, в чём дело. Возьмите документы.',
        'Не ждите последнего дня: если не уверены, идите в независимую Beratung — там помогут составить Widerspruch.'
      ],
      deadlines: [
        { uncertain: true, title: 'Возражение (Widerspruch) — обычно 1 месяц', text: 'Это ориентир для решений по социальным делам. Точный срок и дата, с которой он считается, указаны в Rechtsbehelfsbelehrung вашего Bescheid.' },
        { uncertain: true, title: 'Проверьте своё письмо', text: 'Если срок в письме другой или он уже почти прошёл — срочно в Beratung или к адвокату.' }
      ],
      contacts: [
        { name: 'Sozialamt', text: 'Ведомство, которое назначает и выплачивает помощь по AsylbLG. Сюда подают Widerspruch и задают вопросы о выплатах.' },
        { name: 'Независимая Beratung', text: 'Asylberatung, Migrationsberatung (Caritas, Diakonie, AWO и местные центры). Помогут прочитать Bescheid и составить Widerspruch.' },
        { name: 'Адвокат по социальному праву', text: 'Fachanwalt für Sozialrecht — если Widerspruch не помог или ситуация сложная. Спросите о стоимости заранее.' }
      ],
      phrases: [
        { de: 'Ich lege Widerspruch gegen Ihren Bescheid vom [Datum] ein.', ru: 'Я подаю возражение на ваше решение от [дата].' },
        { de: 'Bitte bestätigen Sie mir den Eingang meines Widerspruchs schriftlich.', ru: 'Пожалуйста, письменно подтвердите получение моего возражения.' },
        { de: 'Ich habe meinen Bescheid nicht verstanden. Können Sie mir ihn erklären?', ru: 'Я не понял(а) своё решение. Можете объяснить его мне?' },
        { de: 'Meine Leistungen sind nicht gekommen. Können Sie mir sagen, warum?', ru: 'Мои выплаты не пришли. Можете сказать, почему?' },
        { de: 'Welche Unterlagen fehlen Ihnen noch?', ru: 'Каких документов вам ещё не хватает?' }
      ],
      terms: [
        { de: 'AsylbLG', ru: 'закон о выплатах и помощи просителям убежища' },
        { de: 'Sozialamt', ru: 'социальное ведомство' },
        { de: 'Bescheid', ru: 'письмо-решение ведомства' },
        { de: 'Widerspruch', ru: 'возражение на решение ведомства' },
        { de: 'Rechtsbehelfsbelehrung', ru: 'разъяснение о порядке и сроке обжалования' },
        { de: 'Aktenzeichen', ru: 'номер дела в ведомстве' },
        { de: 'Leistungen', ru: 'выплаты, пособия' },
        { de: 'Einschreiben', ru: 'заказное письмо' }
      ]
    },

    /* 6. ПЕРЕСЕЛЯЮТ */
    {
      id: 'relocation',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 10.5 12 4l8 6.5"/><path d="M6 9.5v9.8h12V9.5"/><path d="M9.4 15h5.2m-2.1-2.1 2.1 2.1-2.1 2.1"/></svg>',
      title: 'Переселяют',
      short: 'Перевод в другое жильё: что важно',
      meaning: [
        'Вас могут переселить в другое общежитие или жильё (Aufnahmeeinrichtung, Gemeinschaftsunterkunft) или попросить освободить место. Обычно об этом приходит письмо или сообщают устно.',
        'Для этой ситуации у нас нет проверенных сроков и правил, поэтому мы не пишем их от себя. Безопаснее всего — сразу показать документ консультанту.'
      ],
      steps: [
        'Попросите письменное уведомление (schriftliche Mitteilung): кто переселяет, куда, когда и на каком основании.',
        'Сфотографируйте документ и сохраните его. Если просят подписать получение — попросите копию себе.',
        'Не подписывайте документы, которых не понимаете, и не соглашайтесь сразу на устные требования.',
        'Обратитесь в Beratung или в социальную службу вашего общежития (Sozialbetreuung) и объясните ситуацию.',
        'Уточните детали: куда вас переселяют, до какого числа, что можно взять с собой, кто поможет перевезти вещи.',
        'Если вас торопят, называют близкую дату или угрожают выселением или депортацией — идите в Beratung в тот же день, при необходимости к адвокату.'
      ],
      deadlines: [
        { uncertain: true, title: 'Проверенного срока нет', text: 'Мы не можем назвать срок, не выдумывая. Если в вашем уведомлении указана дата — она важна. Если дата близко, обращайтесь в Beratung сразу.' }
      ],
      contacts: [
        { name: 'Независимая Beratung', text: 'Asylberatung, Migrationsberatung (Caritas, Diakonie, AWO и местные центры). Покажите им документ о переселении.' },
        { name: 'Sozialbetreuung в общежитии', text: 'Социальный работник или администрация общежития. Спросите, кто отвечает за переселение.' },
        { name: 'Адвокат по миграционному праву', text: 'Нужен, если ситуация срочная, есть угроза выселения или депортации.' }
      ],
      phrases: [
        { de: 'Ich habe ein Schreiben über meine Verlegung bekommen. Bitte erklären Sie mir, was das bedeutet.', ru: 'Я получил(а) письмо о моём переселении. Пожалуйста, объясните, что это значит.' },
        { de: 'Wohin soll ich umziehen und bis wann?', ru: 'Куда и до какого срока я должен(на) переехать?' },
        { de: 'Ich möchte das Schreiben prüfen lassen. Bitte geben Sie mir eine Kopie.', ru: 'Я хочу, чтобы письмо проверили. Пожалуйста, дайте мне копию.' },
        { de: 'Bitte bestätigen Sie mir alles schriftlich.', ru: 'Пожалуйста, подтвердите мне всё письменно.' },
        { de: 'Ich brauche Unterstützung beim Umzug. Wer hilft mir?', ru: 'Мне нужна помощь с переездом. Кто мне поможет?' }
      ],
      terms: [
        { de: 'Verlegung', ru: 'перевод, переселение в другое место' },
        { de: 'Aufnahmeeinrichtung', ru: 'приёмный центр для просителей убежища' },
        { de: 'Gemeinschaftsunterkunft', ru: 'общежитие для беженцев' },
        { de: 'schriftliche Mitteilung', ru: 'письменное уведомление' },
        { de: 'Sozialbetreuung', ru: 'социальная служба (например, в общежитии)' },
        { de: 'Abschiebung', ru: 'депортация, принудительное выдворение' }
      ]
    },

    /* 7. ОСТАНОВИЛА ПОЛИЦИЯ */
    {
      id: 'police',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3.2 19 6v5.3c0 4.4-2.9 7.6-7 9.5-4.1-1.9-7-5.1-7-9.5V6l7-2.8Z"/><path d="m9.2 11.8 2 2 3.8-3.8"/></svg>',
      title: 'Остановила полиция',
      short: 'Проверка документов: ваши права',
      meaning: [
        'Полиция может остановить вас на улице, в транспорте или в общежитии и проверить документы. Это неприятно, но само по себе не значит, что у вас проблемы с Asyl.',
        'Для этой ситуации у нас нет проверенных сроков, поэтому мы их не придумываем. Главное — вести себя спокойно, понимать, что происходит, и потом обратиться в Beratung.'
      ],
      steps: [
        'Оставайтесь спокойны, не бегите и не сопротивляйтесь. Держите руки так, чтобы их было видно.',
        'Если просят документы — покажите паспорт, Ankunftsnachweis или Aufenthaltsgestattung, если они у вас есть. Если документа нет — спокойно скажите об этом.',
        'Сообщите имя и дату рождения. Если не понимаете вопрос, скажите «Ich verstehe Sie nicht» и попросите переводчика (Dolmetscher).',
        'Не подписывайте документы, которых не понимаете. Попросите копию или объяснение.',
        'Спросите, что происходит и куда вас везут. Запомните имя, номер сотрудника и участок (Dienststelle).',
        'Если вас задержали или везут в участок — попросите связаться с вашей Beratung или адвокатом.',
        'После проверки сразу расскажите о случившемся в Beratung. Возьмите с собой все бумаги, которые вам дали.'
      ],
      deadlines: [
        { uncertain: true, title: 'Проверенного срока нет', text: 'Сроков для этой ситуации мы не выдумываем. Если вас задержали или составили протокол — срочно обратитесь в Beratung или к адвокату, не откладывайте.' }
      ],
      contacts: [
        { name: 'Независимая Beratung', text: 'Asylberatung, Migrationsberatung. Расскажите, что произошло, и покажите все документы от полиции.' },
        { name: 'Адвокат по миграционному праву', text: 'Нужен, если составили протокол, задержали, изъяли документы или пришло письмо после проверки.' }
      ],
      phrases: [
        { de: 'Guten Tag. Hier sind meine Dokumente.', ru: 'Здравствуйте. Вот мои документы.' },
        { de: 'Ich verstehe Sie nicht. Brauche ich einen Dolmetscher?', ru: 'Я вас не понимаю. Мне нужен переводчик?' },
        { de: 'Warum werde ich kontrolliert?', ru: 'Почему меня проверяют?' },
        { de: 'Wohin bringen Sie mich?', ru: 'Куда вы меня везёте?' },
        { de: 'Ich möchte meine Beratungsstelle anrufen.', ru: 'Я хочу позвонить в свой консультационный центр.' },
        { de: 'Wie ist Ihr Name und Ihre Dienststelle?', ru: 'Как ваше имя и какой у вас участок?' },
        { de: 'Ich möchte das nicht unterschreiben, weil ich es nicht verstehe.', ru: 'Я не хочу это подписывать, потому что не понимаю.' }
      ],
      terms: [
        { de: 'Polizei', ru: 'полиция' },
        { de: 'Kontrolle', ru: 'проверка' },
        { de: 'Dienststelle', ru: 'полицейский участок, подразделение' },
        { de: 'Dolmetscher', ru: 'переводчик' },
        { de: 'Pass', ru: 'паспорт' },
        { de: 'Ankunftsnachweis', ru: 'документ, который выдают после регистрации заявления' },
        { de: 'Aufenthaltsgestattung', ru: 'документ о праве находиться в Германии во время процедуры Asyl' },
        { de: 'Beratung', ru: 'консультация, консультационный центр' }
      ]
    },

    /* 8. ДОГОВОР И ПОДПИСКИ */
    {
      id: 'contracts',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M13.5 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6"/><path d="M9 8h6M9 11.5h4"/><path d="m14.5 18.9.4-2.4 4.3-4.3a1.5 1.5 0 0 1 2.1 2.1l-4.3 4.3-2.5.3Z"/></svg>',
      title: 'Договор и подписки',
      short: 'Как отменить и не попасть на деньги',
      meaning: [
        'Речь о договорах на телефон, интернет, фитнес, страховку, доставку или подписках — особенно если договор предлагают подписать на улице, в магазине или в интернете.',
        'Проверенных сроков для этой ситуации у нас нет, поэтому мы не называем конкретных чисел. Сроки отмены и расторжения смотрите в тексте договора и уточняйте в Beratung.'
      ],
      steps: [
        'Не подписывайте договор на месте, если не понимаете условия. Попросите текст с собой и время подумать.',
        'Возьмите копию договора и все бумаги, которые вам дали. Сфотографируйте их.',
        'Проверьте, что написано: кто стороны, сколько и за что вы платите, как и в какой срок можно отказаться или расторгнуть договор.',
        'Если хотите отказаться или расторгнуть договор — сделайте это письменно (Widerruf или Kündigung), оставьте себе копию и подтверждение отправки.',
        'Не передавайте данные банковской карты и коды из СМС незнакомым людям, не переводите деньги по просьбе «помощников».',
        'Если договор уже подписан и вы не уверены, что делать, — идите в Beratung с договором как можно скорее.',
        'Часто у договоров, заключённых на дому или онлайн, есть право на отказ (Widerrufsrecht). Его срок смотрите в договоре и уточняйте в Beratung.'
      ],
      deadlines: [
        { uncertain: true, title: 'Проверенного срока нет', text: 'Мы не называем срок, которого не проверяли. Срок отказа (Widerrufsfrist) или расторжения (Kündigungsfrist) смотрите в договоре и уточняйте в Beratung. Не тяните: чем раньше, тем лучше.' }
      ],
      contacts: [
        { name: 'Независимая Beratung', text: 'Asylberatung, Migrationsberatung, потребительские консультации (Verbraucherzentrale). Помогут прочитать договор и написать отказ; условия и стоимость уточните заранее.' },
        { name: 'Адвокат', text: 'Если сумма большая или приходят письма от коллекторов — срочно обратитесь в Beratung, чтобы вам подсказали адвоката.' }
      ],
      phrases: [
        { de: 'Ich möchte den Vertrag widerrufen.', ru: 'Я хочу отказаться от договора (отменить его).' },
        { de: 'Ich möchte den Vertrag kündigen. Bitte bestätigen Sie mir das schriftlich.', ru: 'Я хочу расторгнуть договор. Пожалуйста, подтвердите это письменно.' },
        { de: 'Bitte geben Sie mir eine Kopie des Vertrags.', ru: 'Пожалуйста, дайте мне копию договора.' },
        { de: 'Ich möchte den Vertrag erst prüfen. Ich unterschreibe nicht sofort.', ru: 'Я хочу сначала проверить договор. Я не подписываю сразу.' },
        { de: 'Welche Frist gilt für den Widerruf?', ru: 'Какой срок действует для отказа от договора?' }
      ],
      terms: [
        { de: 'Vertrag', ru: 'договор' },
        { de: 'Widerruf', ru: 'отказ от договора (отмена)' },
        { de: 'Widerrufsfrist', ru: 'срок, в течение которого можно отказаться от договора' },
        { de: 'Kündigung', ru: 'расторжение договора' },
        { de: 'Unterschrift', ru: 'подпись' },
        { de: 'Kopie', ru: 'копия' },
        { de: 'schriftlich', ru: 'письменно' }
      ]
    }
  ],

  /* Типы сроков для калькулятора. Сроки — строго из проверенных фактов. */
  calcTypes: [
    {
      id: 'klage',
      label: 'Иск при отказе — 2 недели',
      law: '§ 74 AsylG',
      kind: 'days',
      n: 14,
      todo: 'Срочно обратитесь в Beratung или к адвокату по миграционному праву. Иск подаётся в Verwaltungsgericht — административный суд. В Ausländerbehörde обжаловать отказ BAMF не помогут.'
    },
    {
      id: 'evidence',
      label: 'Доказательства при отказе — 1 месяц',
      law: '§ 74 AsylG',
      kind: 'months',
      n: 1,
      todo: 'Доказательства и основания для суда нужно сообщить в течение 1 месяца после вручения решения. Это отдельный срок, он тоже считается от даты вручения, а не от конца двухнедельного срока на иск. Делайте это вместе с адвокатом или в Beratung.'
    },
    {
      id: 'eil',
      label: 'Eilantrag при явно необоснованном отказе — 1 неделя',
      law: '§ 36 AsylG, § 80 Abs. 5 VwGO',
      kind: 'days',
      n: 7,
      todo: 'Немедленно идите в Beratung или к адвокату: срок всего 1 неделя. Речь о срочной защите (Eilantrag), если в письме отказ назван явно необоснованным (offensichtlich unbegründet).'
    },
    {
      id: 'widerspruch',
      label: 'Возражение (Widerspruch) по выплатам — обычно 1 месяц',
      law: 'AsylbLG; точный срок — в вашем письме',
      kind: 'months',
      n: 1,
      todo: 'Напишите возражение (Widerspruch) письменно в Sozialamt — лучше вместе с Beratung. Точный срок и адресат указаны в Rechtsbehelfsbelehrung вашего письма.'
    }
  ],

  /* Федеральные земли — для учёта праздников при переносе срока. */
  states: [
    { id: 'bw', name: 'Baden-Württemberg' },
    { id: 'by', name: 'Bayern (Бавария)' },
    { id: 'be', name: 'Berlin' },
    { id: 'bb', name: 'Brandenburg' },
    { id: 'hb', name: 'Bremen' },
    { id: 'hh', name: 'Hamburg' },
    { id: 'he', name: 'Hessen' },
    { id: 'mv', name: 'Mecklenburg-Vorpommern' },
    { id: 'ni', name: 'Niedersachsen' },
    { id: 'nw', name: 'Nordrhein-Westfalen' },
    { id: 'rp', name: 'Rheinland-Pfalz' },
    { id: 'sl', name: 'Saarland' },
    { id: 'sn', name: 'Sachsen' },
    { id: 'st', name: 'Sachsen-Anhalt' },
    { id: 'sh', name: 'Schleswig-Holstein' },
    { id: 'th', name: 'Thüringen' }
  ]
};
