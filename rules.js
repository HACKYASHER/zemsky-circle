"use strict";

const ZemskyRules = (() => {
  const MAX = Object.freeze({ supplies: 10, support: 10, unity: 10, threat: 6 });
  const ROUTE = Object.freeze([
    { name: "Нижний Новгород", date: "Осень 1611 · начало ополчения", hint: "Здесь начинает складываться Второе ополчение. Сначала нужны люди, средства и доверие городов." },
    { name: "Ярославль", date: "Весна–лето 1612 · Совет всея земли", hint: "В Ярославле ополчение укрепилось и провело несколько месяцев. Здесь особенно важны снабжение и согласие." },
    { name: "Москва", date: "Осень 1612 · освобождение столицы", hint: "Дойти до Москвы — ещё не конец пути. Впереди нужно договориться о будущем страны." },
    { name: "Земский собор", date: "Февраль 1613 · решение о новом государе", hint: "Итог зависит от общего решения: поддержка, согласие и запасы должны сохраниться до конца партии." }
  ]);
  const EVENTS = Object.freeze([
    {
      title: "Призыв в Нижнем Новгороде",
      fact: "В 1611 году в Нижнем Новгороде начало складываться Второе ополчение. В игре первые решения задают тон всей кампании.",
      choices: [
        { title: "Сначала заручиться поддержкой", effect: { support: 2, supplies: -1 }, result: "Команда обратилась к городам за помощью." },
        { title: "Наполнить обоз", effect: { supplies: 2, unity: -1 }, result: "Первые средства направили на обоз." }
      ]
    },
    {
      title: "Сбор средств и припасов",
      fact: "Для похода требовались деньги, продовольствие и снаряжение. Ресурсы можно собрать быстро, но важно не потерять доверие.",
      choices: [
        { title: "Сбор по согласию", effect: { supplies: 2, support: 1 }, result: "Города внесли посильный вклад." },
        { title: "Чрезвычайный сбор", effect: { supplies: 3, support: -1, threat: 1 }, result: "Запасы пополнили ценой недовольства." }
      ]
    },
    {
      title: "Ярославль становится опорой",
      fact: "Весной 1612 года ополчение пришло в Ярославль и оставалось там до лета. Город стал важным центром сбора и управления.",
      choices: [
        { title: "Поддержать жителей города", effect: { support: 1, unity: 1, supplies: -1 }, result: "Забота о городе укрепила взаимное доверие." },
        { title: "Сосредоточиться на обозе", effect: { supplies: 2, support: -1 }, result: "Главным приоритетом стало снабжение." }
      ]
    },
    {
      title: "Совет всея земли",
      fact: "В Ярославле действовал Совет всея земли — временный центр управления. В игре это повод проверить, готовы ли участники уступать друг другу.",
      choices: [
        { title: "Обсудить план вместе", effect: { unity: 2, supplies: -1 }, result: "Совет согласовал общий план." },
        { title: "Принять решение быстро", effect: { supplies: 2, unity: -1, threat: 1 }, result: "Решение ускорило сбор, но усилило разногласия." }
      ]
    },
    {
      title: "Дорога к Москве",
      fact: "Летом 1612 года ополчение выступило из Ярославля к Москве. Долгий путь требовал выбирать между осторожностью и скоростью.",
      choices: [
        { title: "Идти осторожно", effect: { supplies: -1, threat: -1 }, result: "Команда уделила внимание безопасности пути." },
        { title: "Не задерживаться", effect: { threat: 1, unity: 1 }, result: "Решительный настрой поддержал участников, но обстановка стала опаснее." }
      ]
    },
    {
      title: "К общему решению",
      fact: "После освобождения Москвы в октябре 1612 года был созван Земский собор. В феврале 1613 года участники достигли согласия об избрании Михаила Фёдоровича.",
      choices: [
        { title: "Собирать представителей", effect: { unity: 2, supplies: -1 }, result: "Стороны сделали шаг к общему решению." },
        { title: "Снизить напряжение", effect: { threat: -1, support: 1 }, result: "Команда постаралась сохранить порядок и доверие." }
      ]
    }
  ]);
  const BETWEEN_ROUND_FACTS = Object.freeze([
    {
      title: "С чего началось Второе ополчение",
      text: "Осенью 1611 года в Нижнем Новгороде по призыву Кузьмы Минина начали собирать новое ополчение. В нашей игре роли старосты, казначея, воеводы и посланника — собирательные: они показывают, сколько разных задач нужно было решать одновременно.",
      source: "Историческая опора: материалы Ярославского музея-заповедника о Втором ополчении."
    },
    {
      title: "Путь через города",
      text: "К ополчению присоединялись люди из разных городов и земель. Его устойчивость зависела не только от военной силы: требовалось договариваться, собирать средства и поддерживать порядок.",
      source: "Историческая опора: материалы экспозиции «История Ярославского края»."
    },
    {
      title: "Почему важен Ярославль",
      text: "Второе ополчение находилось в Ярославле с весны до лета 1612 года. За эти месяцы город стал важным местом сбора и подготовки похода.",
      source: "Историческая опора: справка Ярославской областной Думы о памятных датах региона."
    },
    {
      title: "Совет всея земли",
      text: "В Ярославле действовал Совет всея земли — временный орган управления. Он помогал связывать интересы разных городов и отрядов. Именно поэтому в игре шкала согласия влияет на общий исход.",
      source: "Историческая опора: исследовательская хронология событий 1612 года на портале «Открытый текст»."
    },
    {
      title: "Из Ярославля — к Москве",
      text: "Летом 1612 года ополчение двинулось к Москве. Освобождение столицы стало поворотным событием, однако государству всё ещё требовалось восстановить управление.",
      source: "Историческая опора: Ярославская областная Дума и исследовательская хронология портала «Открытый текст»."
    },
    {
      title: "Решение Земского собора",
      text: "21 февраля по старому стилю (3 марта по новому стилю) 1613 года участники Земского собора достигли согласия об избрании Михаила Фёдоровича. В игре это финальная проверка: удалось ли сохранить ресурсы и договориться.",
      source: "Историческая опора: Музеи Московского Кремля, материал «Заседание Земского собора»."
    }
  ]);
  const ROLES = Object.freeze([
    { key: "elder", name: "Староста", icon: "⌂", description: "Связывает города и людей." },
    { key: "treasurer", name: "Казначей", icon: "◈", description: "Следит за запасами и сборами." },
    { key: "commander", name: "Воевода", icon: "⚔", description: "Выбирает темп и путь похода." },
    { key: "envoy", name: "Посланник", icon: "✉", description: "Ищет согласие между сторонами." }
  ]);

  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  const CHAPTERS = Object.freeze([
    { name:"Нижегородский сбор", goal:"К концу раунда иметь 4 запаса после расходов и 5 поддержки.", need:{supplies:4,support:5},
      dilemma:"Города готовы помочь. Договоритесь, чем оплатите сбор и хватит ли припасов на дорогу.",
      options:[["Собрать добровольные взносы",{supplies:1,support:1},"Города вносят посильную помощь."],["Взять провиант в долг",{supplies:4},"Обоз пополнится сейчас. В следующем раунде из запасов спишут 2.",2]] },
    { name:"Дорога в Ярославль", goal:"К концу раунда прибыть в Ярославль и удержать угрозу на уровне 4 или ниже.", place:1, maxThreat:4,
      dilemma:"Нужно привести обоз в Ярославль. Воевода выберет дорогу после того, как казначей решит вопрос припасов.",
      options:[["Договориться о ночлеге",{supplies:-1,threat:-1},"Ночлег обойдётся в запас, зато караван отдохнёт."],["Пройти без остановки",{unity:-1,threat:1},"Припасы останутся в обозе. Усталость усилит разногласия."]] },
    { name:"Совет всея земли", goal:"Получить первую грамоту и завершить раунд с согласием не ниже 5.", charters:1, need:{unity:5},
      dilemma:"Посланнику нужна поддержка городов, чтобы получить грамоту. Староста может поднять её до его хода.",
      options:[["Выслушать представителей",{supplies:-1,unity:2},"Споры станут тише, но совету нужны припасы."],["Заручиться помощью посадов",{support:2,unity:-1},"Посады помогут, а остальным придётся уступить."]] },
    { name:"Подступы к Москве", goal:"Дойти до Москвы и закончить раунд с угрозой не выше 4.", place:2,maxThreat:4,
      dilemma:"У команды ограниченное время для перехода. Если Ярославль ещё не достигнут, сначала нужно наверстать путь.",
      options:[["Пополнить запасы в пути",{supplies:3,threat:1},"Поиск припасов задержит отряд и поднимет угрозу."],["Договориться о проходе",{support:-1,threat:-1},"Города обеспечат безопасный проход, но попросят уступок."]] },
    { name:"Согласие городов", goal:"Собрать две грамоты и сохранить согласие не ниже 5.",charters:2,need:{unity:5},
      dilemma:"Грамоты нужны для созыва Собора в следующем раунде. Посланник может получить только одну за ход.",
      options:[["Поддержать городские дворы",{supplies:-1,support:2},"Помощь жителям прибавит доверия."],["Созвать переговоры",{supplies:-1,unity:2},"Представители договорятся за общим столом."]] },
    { name:"Земский собор", goal:"Созвать Собор, оставить после расходов 3 запаса, по 5 поддержки и согласия и удержать угрозу до 3.",place:3,need:{supplies:3,support:5,unity:5},maxThreat:3,
      dilemma:"Посланник созывает Собор последним. Остальные роли готовят для него поддержку, согласие и обоз.",
      options:[["Оплатить приезд делегатов",{supplies:-1,unity:2},"Делегаты смогут прибыть к общему решению."],["Просить добровольной помощи",{supplies:2,support:-1},"Припасов станет больше. Осталось удержать доверие городов."]] }
  ]);
  const CHAPTER_EVENTS = CHAPTERS.map(chapter => ({
    title:chapter.name, fact:chapter.dilemma,
    choices:chapter.options.map(([title,effect,result,debt])=>({title,effect,result,debt}))
  }));
  // One opportunity per council decision. It lives until the end of the chapter.
  const CAMPAIGN_OPPORTUNITIES = [
    [
      {role:"elder", title:"Открыть подписной лист", text:"Горожане обещали помощь. Потратьте один запас, чтобы устроить сбор и заручиться поддержкой.", effect:{supplies:-1,support:3}, min:{supplies:1}},
      {role:"treasurer", title:"Разложить платежи", text:"Часть долга оплатят участники сбора. Снимите долг следующего раунда ценой согласия.", effect:{unity:-2}, cancelDebt:true},
      {role:"envoy", title:"Закрепить союз городов", text:"Высокая поддержка позволяет договориться об общем обозе.", effect:{supplies:2,unity:2}, min:{support:6}}
    ],
    [
      {role:"commander", title:"Пройти по следу проводника", text:"За один запас проводник доведёт обоз до Ярославля и снимет часть угрозы.", effect:{supplies:-1,threat:-1}, min:{supplies:1}, from:0, placeTo:1},
      {role:"treasurer", title:"Пустить обоз налегке", text:"Облегчите переход. Охрана обойдётся дешевле, но часть припасов придётся оставить.", effect:{supplies:-1,threat:-2}, min:{supplies:1}},
      {role:"commander", title:"Переправиться по льду", text:"Пройдите в Ярославль без расхода запасов. Если отряды спорят, переправа сорвётся.", effect:{threat:1}, min:{unity:5}, from:0, placeTo:1}
    ],
    [
      {role:"envoy", title:"Получить грамоту при свидетелях", text:"При достаточном согласии совет утвердит грамоту без расхода запасов.", effect:{}, min:{unity:6,support:4}, charter:true},
      {role:"elder", title:"Договориться с посадом", text:"Используйте помощь посадов: поддержка и припасы вырастут, но на переговорах потеряется время.", effect:{support:1,supplies:2,threat:1}},
      {role:"envoy", title:"Провести встречу без огласки", text:"Вы получите грамоту, если к ходу посланника есть запас и согласие. Поддержка снизится.", effect:{supplies:-1,support:-1}, min:{supplies:1,unity:5}, charter:true}
    ],
    [
      {role:"treasurer", title:"Спрятать часть обоза", text:"Разгрузите отряд перед переходом. Угроза снизится, но запасы придётся оставить.", effect:{supplies:-2,threat:-3}, min:{supplies:2}},
      {role:"commander", title:"Войти через открытый тракт", text:"Договорённость позволяет идти к Москве за один запас, если отряд уже в Ярославле.", effect:{supplies:-1}, min:{supplies:1}, from:1, placeTo:2},
      {role:"commander", title:"Вывести обоз в сумерках", text:"При достаточном согласии обоз пройдёт к Москве за два запаса и без роста угрозы.", effect:{supplies:-2}, min:{supplies:2,unity:5}, from:1, placeTo:2}
    ],
    [
      {role:"envoy", title:"Собрать подписи городов", text:"Если города доверяют совету, получите грамоту и поддержите согласие.", effect:{unity:1}, min:{support:6}, charter:true},
      {role:"elder", title:"Примирить уполномоченных", text:"Успешные переговоры укрепят и поддержку, и согласие.", effect:{support:2,unity:2}, min:{unity:5}},
      {role:"treasurer", title:"Наполнить общий обоз", text:"При достаточной поддержке получите припасы без потери согласия.", effect:{supplies:4}, min:{support:5}}
    ],
    [
      {role:"envoy", title:"Созвать Собор при делегатах", text:"Делегаты уже добрались до Москвы. Созыв стоит один запас вместо двух.", effect:{supplies:-1}, min:{supplies:1,support:5,unity:5}, maxThreat:3, from:2, placeTo:3, chartersNeeded:2},
      {role:"treasurer", title:"Собрать последний обоз", text:"Вклад городов даст припасы ценой одной поддержки.", effect:{supplies:4,support:-1}, min:{support:6}},
      {role:"commander", title:"Обеспечить тишину у Собора", text:"Снизьте угрозу и верните уверенность горожанам.", effect:{threat:-3,support:1}, min:{unity:5}}
    ]
  ];
  const THIRD_CHOICES = [
    {title:"Разослать грамоты о сборе", effect:{supplies:-1,support:2}, result:"Города откликнулись. Быстрой помощи пока нет, зато теперь есть с кем заключить союз."},
    {title:"Проверить зимнюю переправу", effect:{supplies:1,unity:-1}, result:"Переправа сбережёт обоз, если отряды сумеют согласовать порядок перехода."},
    {title:"Созвать малый совет", effect:{threat:-1,support:-1}, result:"Говорить в узком кругу проще. Города, которых не позвали, недовольны."},
    {title:"Дождаться сумерек", effect:{threat:-2,unity:-1}, result:"Угроза утихла. Теперь нужно убедить отряды двигаться сообща."},
    {title:"Попросить города об общем обозе", effect:{unity:1,support:-1}, result:"Совет согласен собрать обоз. Осталось заручиться доверием самих городов."},
    {title:"Успокоить Москву перед Собором", effect:{unity:1,supplies:-1}, result:"На улицах станет тише, если воевода сумеет удержать порядок."}
  ];
  const STORY_EVENTS = CHAPTER_EVENTS.map((event, round) => ({
    ...event,
    choices:[...event.choices, THIRD_CHOICES[round]].map((choice,index) => ({
      ...choice,
      opening: CAMPAIGN_OPPORTUNITIES[round][index]
    }))
  }));
  function currentOpportunity(game) {
    if (game.edition !== 3 || game.opportunityUsed) return null;
    return CAMPAIGN_OPPORTUNITIES[game.round - 1]?.[game.eventChoice?.index] || null;
  }
  function opportunityAction(game, opening) {
    const missing = [];
    const names = {supplies:"запасы",support:"поддержка",unity:"согласие"};
    for (const [key, min] of Object.entries(opening.min || {})) {
      if (game.tracks[key] < min) missing.push(names[key] + " " + game.tracks[key] + " из " + min);
    }
    if (opening.from !== undefined && game.place !== opening.from) missing.push("нужно быть в пункте «" + ROUTE[opening.from].name + "»");
    if (opening.maxThreat !== undefined && game.tracks.threat > opening.maxThreat) missing.push("угроза не выше " + opening.maxThreat);
    if (opening.charter && game.charters >= 2) missing.push("две грамоты уже собраны");
    if (opening.charter && game.place < 1) missing.push("сначала нужно добраться до Ярославля");
    if (opening.chartersNeeded && game.charters < opening.chartersNeeded) missing.push("нужно собрать две грамоты");
    return {
      ...opening, id:"opportunity", can:!missing.length, special:true,
      requirement: missing.join(" · "),
      note: effectText(opening.effect)
    };
  }


  function chapterFor(game) { return game.edition >= 2 ? CHAPTERS[game.round - 1] : null; }
  function eventFor(game) { const events = game.edition === 3 ? STORY_EVENTS : chapterFor(game) ? CHAPTER_EVENTS : EVENTS;
    return events[game.round - 1]; }
  function chapterGaps(game, tracks = game.tracks) {
    const chapter = chapterFor(game);
    if (!chapter) return [];
    const gaps = [];
    if (game.place < (chapter.place || 0)) gaps.push("дойти до пункта «" + ROUTE[chapter.place].name + "»");
    if ((game.charters || 0) < (chapter.charters || 0)) gaps.push("собрать грамот — " + chapter.charters);
    const labels = {supplies:"запасы", support:"поддержка", unity:"согласие"};
    for (const [key,value] of Object.entries(chapter.need || {})) {
      if (tracks[key] < value) gaps.push(labels[key] + " " + tracks[key] + " из " + value);
    }
    if (tracks.threat > (chapter.maxThreat ?? MAX.threat)) gaps.push("снизить угрозу до " + chapter.maxThreat);
    return gaps;
  }
  function campaignActions(game, role) {
    const {supplies,support,unity,threat} = game.tracks;
    const option = (id,title,text,effect,extra={}) => ({id,title,text,effect,note:effectText(effect),can:true,...extra});
    if (role === "elder") return [
      option("aid","Открыть городские амбары","Попросите города отдать часть запасов. Доверие снизится.",{supplies:3,support:-1}),
      option("people","Поддержать посад","Потратьте запас на помощь жителям, чтобы подготовить грамоту.",{supplies:-1,support:2},{can:supplies>=1,requirement:"Нужен 1 запас."}),
      option("assembly","Собрать общий совет","Потратьте время на переговоры. Задержка прибавит угрозу.",{unity:2,threat:1})
    ];
    if (role === "treasurer") return [
      option("trade","Закупить припасы","Сильная поддержка даёт скидку. Сбор отнимает согласие.",{supplies:support>=5?3:2,unity:-1}),
      option("ration","Ввести строгий паёк","Сохраните припасы, но поднимете недовольство в городах.",{supplies:2,support:-1}),
      option("defer","Занять припасы","Получите 4 запаса сейчас. В конце следующего раунда верните 2.",{supplies:4},{debt:2,can:game.round<6 && !game.nextDebt,requirement:game.round===6?"В последнем раунде новый долг недоступен.":"Уже есть обязательство на следующий раунд."})
    ];
    if (role === "commander") {
      const canTravel = game.place < 2 && game.round >= (game.place === 0 ? 2 : 4);
      const options = [
        option("scout","Выслать дозор","Потратьте один запас и уменьшите угрозу на два.",{supplies:-1,threat:-2},{can:supplies>=1,requirement:"Нужен 1 запас."}),
        option("camp","Привести лагерь в порядок","Переведите усилия с дороги на порядок. Разногласия усилятся.",{threat:-1,unity:-1})
      ];
      if (game.place < 2) options.unshift(
        option("road","Идти короткой дорогой","Переход к следующему городу. Марш повышает угрозу.",{supplies:-2,threat:2},{placeTo:game.place+1,can:canTravel&&supplies>=2,requirement:canTravel?"Нужны 2 запаса.":"Выход на этот участок ещё не открыт."}),
        option("route","Обойти опасный участок","Переход к следующему городу с меньшим риском.",{supplies:-3,threat:1},{placeTo:game.place+1,can:canTravel&&supplies>=3,requirement:canTravel?"Нужны 3 запаса.":"Выход на этот участок ещё не открыт."})
      );
      return options;
    }
    if (role === "envoy") {
      const hasCharter = (game.charters || 0) >= 2;
      const options = [
        option("truce","Примирить отряды","Потратьте запас на переговоры и восстановите согласие.",{supplies:-1,unity:2},{can:supplies>=1,requirement:"Нужен 1 запас."}),
        option("appeal","Обратиться к городам","Города услышат посланника. В совете придётся пойти на уступку.",{support:2,unity:-1}),
        option("charter","Получить грамоту","Грамота останется до конца партии. За один ход можно получить одну.",{supplies:-1},{charter:true,can:game.place>=1 && support>=5 && unity>=4 && supplies>=1 && !hasCharter,requirement:hasCharter?"Обе грамоты уже собраны.":"Нужны Ярославль, 1 запас, 5 поддержки и 4 согласия."})
      ];
      if (game.round===6 && game.place===2) options.unshift(option("convene","Созвать Земский собор","Потратьте 2 запаса. Часть обоза потребуется и для итогового снабжения.",{supplies:-2},{placeTo:3,can:hasCharter&&supplies>=2&&support>=5&&unity>=5&&threat<=3,requirement:"Нужны две грамоты, 2 запаса, по 5 поддержки и согласия и угроза до 3."}));
      return options;
    }
    return [];
  }
  function roleIndexFor(game) { return ROLES.findIndex(role => !game.actionsDone[role.key]); }
  function assignedPlayerId(game, roleIndex) {
    return game.playerOrder[(roleIndex + game.round - 1) % game.playerOrder.length];
  }
  function effectText(effects) {
    const names = { supplies: "запаса", support: "поддержки", unity: "согласия", threat: "угрозы" };
    return Object.entries(effects || {}).filter(([, amount]) => amount !== 0).map(([key, amount]) =>
      (amount > 0 ? "+" : "−") + Math.abs(amount) + " " + names[key]
    ).join(" · ") || "без изменений";
  }
  function applyEffects(game, effects) {
    const changed = {};
    for (const [key, amount] of Object.entries(effects || {})) {
      const old = game.tracks[key];
      game.tracks[key] = clamp(old + amount, 0, MAX[key]);
      changed[key] = game.tracks[key] - old;
    }
    return changed;
  }
  function collapseReason(game) {
    if (game.tracks.threat >= MAX.threat) return "Угроза достигла критического уровня — порядок не удалось сохранить.";
    if (game.tracks.support <= 0) return "Поддержка исчезла — города больше не готовы помогать общему делу.";
    if (game.tracks.unity <= 0) return "Согласие распалось — команда не смогла продолжить общий путь.";
    if (game.shortages >= 2) return "Лагерь дважды подряд не смог покрыть расходы на припасы.";
    return "";
  }
  const ENDINGS = Object.freeze({
    accord: {title:"Города скрепили союз", tone:"dawn", story:"Листы с подписями легли на стол. За дверью Собора ждали гонцы: теперь каждый из них повезёт домой одну и ту же весть о принятом решении."},
    victory: {title:"Собор состоялся", tone:"dawn", story:"Последние возражения прозвучали уже под утро. Запасов хватило, и города сумели принять общее решение. Обоз готов к обратной дороге."},
    threat: {title:"Тревога у заставы", tone:"storm", story:"По лагерю пробежала тревога. Обоз остановился, дозоры разошлись по дороге, и совет потерял возможность продолжать поход."},
    support: {title:"Ворота не открылись", tone:"storm", story:"Гонцы вернулись с пустыми руками. За воротами городов остались обещанные припасы и люди. Без их поддержки поход пришлось остановить."},
    unity: {title:"Совет разошёлся", tone:"council", story:"Участники один за другим оставили стол. По дороге ещё можно было идти, но общего решения, ради которого собиралось ополчение, больше не было."},
    supplies: {title:"Пустой обоз", tone:"storm", story:"На вторую ночь подряд котлы остались пустыми. Казначей пересчитал остатки, а отрядам пришлось разойтись в поисках пропитания."},
    road: {title:"Слишком поздняя дорога", tone:"storm", story:"Время истекло, пока обоз был в пути. Делегаты ждали новостей из Москвы, но отряд не успел туда добраться."},
    charters: {title:"Не хватило подписей", tone:"council", story:"На столе лежали грамоты, но собрать нужные подписи не удалось. Несколько городов остались без голоса, и посланник отложил созыв."},
    unconvened: {title:"Делегаты не сели за стол", tone:"council", story:"Ополчение дошло до Москвы. Представители городов приехали, но созвать Собор к назначенному сроку не удалось."},
    fragile: {title:"Решение отложено", tone:"council", story:"Собор открылся. После долгого разговора участники разошлись, так и не закрепив общий итог. Дорога позади, а работа совета ещё не закончена."}
  });
  function endingCode(game, won) {
    if (won) return game.edition === 3 && game.tracks.support >= 7 && game.tracks.unity >= 7 && game.tracks.threat <= 1 ? "accord" : "victory";
    if (game.tracks.threat >= MAX.threat) return "threat";
    if (game.tracks.support <= 0) return "support";
    if (game.tracks.unity <= 0) return "unity";
    if (game.shortages >= 2) return "supplies";
    if (game.place < 2) return "road";
    if (chapterFor(game) && game.charters < 2) return "charters";
    return game.place < 3 ? "unconvened" : "fragile";
  }
  function endingFor(game) {
    return ENDINGS[game.ending] || ENDINGS[endingCode(game, game.won)];
  }


  function conclude(game, won, reason) {
    game.phase = "finished";
    game.finished = true;
    game.won = Boolean(won);
    game.ending = endingCode(game, won);
    game.resultReason = reason;
    game.finishedAt = Date.now();
    game.log.push({ round: game.round, title: won ? "Общее решение найдено" : "Партия завершилась", text: reason });
  }
  function createGame(players) {
    if (!Array.isArray(players) || players.length < 2 || players.length > 4) throw new Error("Для начала партии нужны 2–4 игрока.");
    return {
      edition: 3, charters: 0, debt: 0, nextDebt: 0, chapterReport: "", shortages: 0,
      round: 1, phase: "event", place: 0, playerOrder: players.map(p => p.id),
      tracks: { supplies: 6, support: 6, unity: 6, threat: 2 },
      actionsDone: {}, readyIds: [], eventChoice: null, log: [],
      finished: false, won: false, resultReason: "", createdAt: Date.now()
    };
  }
  function currentActor(game) {
    if (!game || !game.playerOrder.length) return null;
    if (game.phase === "event") {
      const index = (game.round - 1) % game.playerOrder.length;
      return { playerId: game.playerOrder[index], kind: "event", roleKey: null, roleName: null };
    }
    if (game.phase === "actions") {
      const index = roleIndexFor(game);
      if (index < 0) return null;
      return { playerId: assignedPlayerId(game, index), kind: "action", roleKey: ROLES[index].key, roleName: ROLES[index].name };
    }
    return null;
  }
  function actionsFor(game, roleKey) {
    if (chapterFor(game)) {
      const actions = campaignActions(game, roleKey);
      const opening = currentOpportunity(game);
      if (opening?.role === roleKey) actions.unshift(opportunityAction(game, opening));
      return actions;
    }
    switch (roleKey) {
      case "elder":
        return [
          { id: "gather", title: "Собрать помощь городов", text: "Обратиться к посадским и соседним волостям.", effect: { support: 2, supplies: -1 }, note: "+2 поддержка · −1 запас", can: game.tracks.supplies >= 1 },
          { id: "council", title: "Собрать общий совет", text: "Укрепить согласие и снизить напряжение.", effect: { unity: 1, threat: -1 }, note: "+1 согласие · −1 угроза", can: true }
        ];
      case "treasurer":
        return [
          { id: "wagon", title: "Снарядить обоз", text: "Пополнить продовольствие и средства.", effect: { supplies: 3 }, note: "+3 запаса", can: true },
          { id: "levy", title: "Чрезвычайный сбор", text: "Получить больше сейчас, рискуя доверием.", effect: { supplies: 4, support: -1 }, note: "+4 запаса · −1 поддержка", can: true }
        ];
      case "commander":
        if (game.place < 2) return [
          { id: "march", title: "Продвинуться по тракту", text: "Быстрый путь к следующей точке маршрута.", effect: { supplies: -2, threat: 1 }, placeTo: game.place + 1, note: "−2 запаса · +1 угроза · шаг по маршруту", can: game.tracks.supplies >= 2 },
          { id: "carefulMarch", title: "Выбрать безопасный путь", text: "Потратить больше запасов и избежать лишнего риска.", effect: { supplies: -3 }, placeTo: game.place + 1, note: "−3 запаса · шаг по маршруту", can: game.tracks.supplies >= 3 },
          { id: "guard", title: "Укрепить лагерь", text: "Передышка поможет снизить угрозу.", effect: { threat: -1, unity: 1 }, note: "−1 угроза · +1 согласие", can: true }
        ];
        return [
          { id: "secure", title: "Укрепить подступы", text: "Снизить угрозу и вернуть доверие людей.", effect: { threat: -2, support: 1 }, note: "−2 угроза · +1 поддержка", can: true },
          { id: "reserve", title: "Распорядиться запасами", text: "Подготовить команду к решению на соборе.", effect: { supplies: 2, threat: 1 }, note: "+2 запаса · +1 угроза", can: true }
        ];
      case "envoy": {
        const options = [
          { id: "mediate", title: "Посредничать между отрядами", text: "Снизить разногласия и сохранить единство.", effect: { unity: 2 }, note: "+2 согласия", can: true },
          { id: "letters", title: "Отправить грамоты городам", text: "Укрепить поддержку и согласие.", effect: { unity: 1, support: 1, supplies: -1 }, note: "+1 согласие · +1 поддержка · −1 запас", can: game.tracks.supplies >= 1 }
        ];
        if (game.place === 2) options.unshift({
          id: "sobor", title: "Созвать Земский собор", text: "Перейти к общему решению о будущем страны.",
          effect: { supplies: -2, unity: 1 }, placeTo: 3, note: "−2 запаса · +1 согласие · завершить маршрут",
          can: game.tracks.supplies >= 2 && game.tracks.support >= 4 && game.tracks.unity >= 4
        });
        return options;
      }
      default: return [];
    }
  }
  function chooseEvent(game, index, playerName) {
    if (game.phase !== "event") throw new Error("Сейчас нельзя выбирать событие.");
    const choice = eventFor(game)?.choices[index];
    if (!choice) throw new Error("Такого решения нет.");
    const changed = applyEffects(game, choice.effect);
    if (choice.debt) game.nextDebt = choice.debt;
    game.lastDecision = choice.title;
    game.eventChoice = { index, title: choice.title, by: playerName, round: game.round };
    game.log.push({ round: game.round, title: eventFor(game).title + " · " + playerName, text: choice.result + " (" + effectText(changed) + ")." });
    const reason = collapseReason(game);
    if (reason) conclude(game, false, reason);
    else game.phase = "actions";
  }
  function performAction(game, roleKey, actionId, playerName) {
    if (game.phase !== "actions") throw new Error("Сейчас не время выбирать действие.");
    const next = currentActor(game);
    if (!next || next.roleKey !== roleKey) throw new Error("Сейчас ход другой роли.");
    const role = ROLES.find(item => item.key === roleKey);
    const action = actionsFor(game, roleKey).find(item => item.id === actionId);
    if (!action || !action.can) throw new Error("Это действие сейчас недоступно.");
    const changed = applyEffects(game, action.effect);
    game.lastDecision = action.title;
    if (action.debt) game.nextDebt = action.debt;
    if (action.cancelDebt) game.nextDebt = 0;
    if (action.special) game.opportunityUsed = true;
    if (action.charter) game.charters += 1;
    if (Number.isInteger(action.placeTo)) game.place = action.placeTo;
    game.actionsDone[roleKey] = true;
    const routeNote = Number.isInteger(action.placeTo) ? " — теперь " + ROUTE[game.place].name + "." : "";
    const commitment = action.charter ? " · получена грамота" : action.debt ? " · долг " + action.debt + " в следующем раунде" : "";
    const changes = effectText(changed) === "без изменений" ? "" : " (" + effectText(changed) + ").";
    game.log.push({ round: game.round, title: role.name + " · " + playerName, text: action.title + routeNote + commitment + changes });
    const reason = collapseReason(game);
    if (reason) { conclude(game, false, reason); return; }
    if (roleIndexFor(game) < 0) {
      game.phase = "intermission";
      game.readyIds = [];
      game.intermissionFact = BETWEEN_ROUND_FACTS[game.round - 1];
    }
  }
  function upkeepCost(game) {
    return (game.round <= 2 ? 1 : game.round <= 4 ? 2 : 3) + Number(game.tracks.threat >= 4) + (game.debt || 0);
  }
  function finishIntermission(game) {
    if (game.phase !== "intermission") throw new Error("Сейчас нельзя завершить раунд.");
    const dangerSurcharge = game.tracks.threat >= 4;
    const cost = upkeepCost(game);
    if (game.edition === 3) game.shortages = game.tracks.supplies < cost ? (game.shortages || 0) + 1 : 0;
    const upkeep = applyEffects(game, { supplies: -cost });
    game.log.push({ round: game.round, title: "Итог раунда " + game.round, text: "По мере удаления от городов снабжать лагерь труднее" + (dangerSurcharge ? ", а из-за угрозы пришлось усилить охрану" : "") + ". Расходы на дорогу и лагерь: " + effectText(upkeep) + "." });
    const supplyCollapse = collapseReason(game);
    if (supplyCollapse) { conclude(game, false, supplyCollapse); return; }
    const chapter = chapterFor(game);
    const gaps = chapterGaps(game);
    if (chapter) {
      game.chapterReport = gaps.length ? "Не успели: " + gaps.join("; ") + "." : "Цель выполнена. " + chapter.name + ".";
      if (gaps.length && game.round < 6) {
        applyEffects(game, {support:-1, threat:1});
        game.chapterReport += " Потеряна 1 поддержка, угроза выросла на 1.";
      }
      game.log.push({round:game.round, title:chapter.name, text:game.chapterReport});
      if (game.round === 6) {
        conclude(game, gaps.length === 0, gaps.length ? game.chapterReport : "Собор созван. Города договорились, а обоз сохранил запасы.");
        return;
      }
      game.debt = game.nextDebt;
      game.nextDebt = 0;
    }
    const collapse = collapseReason(game);
    if (collapse) { conclude(game, false, collapse); return; }
    if (game.round >= 6) {
      const won = game.place === 3 && game.tracks.supplies >= 2 && game.tracks.support >= 4 && game.tracks.unity >= 4 && game.tracks.threat <= 4;
      const reason = won
        ? "Вы дошли до Земского собора и сохранили условия для общего решения."
        : "К концу шестого раунда не удалось одновременно пройти маршрут и удержать нужные шкалы.";
      conclude(game, won, reason);
      return;
    }
    game.round += 1;
    game.phase = "event";
    game.actionsDone = {};
    game.readyIds = [];
    game.eventChoice = null;
    game.opportunityUsed = false;
    game.intermissionFact = null;
  }
  return Object.freeze({ currentOpportunity, endingFor, eventFor, chapterFor, chapterGaps, CHAPTERS, upkeepCost, MAX, ROUTE, EVENTS, BETWEEN_ROUND_FACTS, ROLES, createGame, currentActor, actionsFor, chooseEvent, performAction, finishIntermission, roleIndexFor });
})();

if (typeof module !== "undefined" && module.exports) module.exports = ZemskyRules;
if (typeof window !== "undefined") window.ZemskyRules = ZemskyRules;
