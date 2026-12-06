"use strict";

(() => {
  const SESSION_KEY = "zemsky-circle-online-session-v1";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));
  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
  const socket = typeof window.io === "function" ? window.io({ autoConnect: true, reconnection: true }) : null;
  let session = readSession();
  let currentRoom = null;
  let myId = session?.playerId || null;
  let toastTimer = null;
  let confirmCallback = null;
  let requestSequence = 0;

  const R = window.ZemskyRules;
  const solo = () => currentRoom?.training === true;
  function enter(byCode) {
    $("#entryError").textContent = "";
    openDialog("entry");
    $(session ? "#resumeButton" : byCode ? "#roomCodeInput" : "#playerName").focus();
  }
  $("#online").onclick = () => enter(false);
  $("#byCode").onclick = () => enter(true);
  $("#practice").onclick = () => {
    const players = ["a", "b"].map(id => ({id, name:"Вы", connected:true}));
    currentRoom = {training:true, players, code:"Тренировка", game:R.createGame(players)};
    practiceTurn();
  };
  function practiceTurn() {
    const g = currentRoom.game;
    currentRoom.phase = g.phase;
    currentRoom.currentActor = R.currentActor(g);
    myId = currentRoom.hostId = currentRoom.currentActor?.playerId || "a";
    currentRoom.allConnectedReady = true;
    render();
  }
  function exitPractice() {
    currentRoom = null;
    myId = session?.playerId || null;
    showScreen("homeScreen");
    updateResumeCard();
  }
  $(".trail").innerHTML = R.ROUTE.map((stop,i) =>
    '<button data-stop="'+i+'"><span aria-hidden="true"></span>'+escapeHTML(stop.name)+'</button>').join("");
  function story(i) {
    const stop = R.ROUTE[i], fact = R.BETWEEN_ROUND_FACTS[[0,2,4,5][i]];
    $("#placeName").textContent = stop.name;
    $("#placeStory").innerHTML = '<b>'+escapeHTML(stop.date)+'</b><p>'+escapeHTML(fact.text)+'</p><p>'+escapeHTML(stop.hint)+'</p><small>'+escapeHTML(fact.source)+'</small>';
    openDialog("place");
  }
  function forecast(index,role,id) {
    if (!canControlActor()) return;
    const game = currentRoom.game;
    const move = role ? R.actionsFor(game,role).find(a=>a.id===id) : R.eventFor(game).choices[index];
    if (!move || move.can === false) return;
    const apply = target => role ? R.performAction(target,role,id,"Вы") : R.chooseEvent(target,index,"Вы");
    const copy = JSON.parse(JSON.stringify(game));
    apply(copy);
    const rows = Object.entries({supplies:"Запасы",support:"Поддержка",unity:"Согласие",threat:"Угроза"}).map(([key,label])=>{
      const before=game.tracks[key], after=copy.tracks[key];
      const change=(after-before)*(key==="threat"?-1:1);
      return '<div class="delta"><span>'+label+'</span><b class="'+(change>0?"gain":change<0?"loss":"")+'">'+before+' → '+after+'</b></div>';
    }).join("");
    const commitment = move.debt ? "В конце следующего раунда верните " + move.debt + ". " :
      move.charter ? "Вы получите грамоту. " : move.cancelDebt ? "Долг следующего раунда будет списан. " : "";
    const opening = move.opening
      ? '<p class="forecast-opening"><b>' + escapeHTML(openingLabel(move.opening)) + '</b><br>' + escapeHTML(move.opening.text) + '</p>'
      : "";
    const route = copy.place!==game.place ? "Переход в пункт «"+R.ROUTE[copy.place].name+"». " : "";
    let note = copy.finished ? copy.resultReason : upkeepLesson(copy);
    if(copy.phase==="intermission"){
      const settled=JSON.parse(JSON.stringify(copy));
      R.finishIntermission(settled);
      note += " После расходов останется " + settled.tracks.supplies + " из 10. " + (settled.finished ? settled.resultReason : settled.chapterReport || "");
    }
    $("#decision").textContent=move.title;
    $("#outcome").innerHTML='<p>'+escapeHTML(role ? R.chapterFor(game) ? move.text : actionLesson(move) : move.result)+'</p>'+rows+opening+'<p class="learning-note">'+escapeHTML(route + commitment + note)+'</p>';
    openDialog("forecast");
    const turn=[game.round,game.phase,currentRoom.currentActor.roleKey,currentRoom.code].join("/");
    $("#commitMove").onclick=()=>{
      safeClose("forecast");
      const g=currentRoom?.game;
      if(!g || !canControlActor() || turn!==[g.round,g.phase,currentRoom.currentActor.roleKey,currentRoom.code].join("/")) return toast("Ход уже сменился.");
      if(solo()){apply(g);practiceTurn();}
      else if(role)roleAction(role,id);
      else eventChoice(index);
    };
  }


  function readSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); }
    catch { return null; }
  }
  function storeSession() {
    try {
      if (!session) localStorage.removeItem(SESSION_KEY);
      else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {}
    updateResumeCard();
  }
  function clearSession() {
    session = null; myId = null; currentRoom = null;
    try { localStorage.removeItem(SESSION_KEY); } catch {}
    updateResumeCard(); showScreen("homeScreen");
  }
  function updateResumeCard() {
    $("#online").firstChild.textContent = session ? session.phase==="finished" ? "Итог партии " : "Моя комната " : "Играть с друзьями ";
    const card = $("#resumeCard");
    if (!card) return;
    card.classList.toggle("hidden", !session);
    $("#createRoomButton").disabled = !socket?.connected || Boolean(session);
    $("#joinRoomButton").disabled = !socket?.connected || Boolean(session);
    if (!session) return;
    const finished = session.phase === "finished";
    $("#resumeTitle").textContent = finished ? "Завершённая партия" : "Ваша сохранённая комната";
    $("#resumeText").textContent = finished ? "Откройте итог, журнал и финальные шкалы." : "Вернитесь в комнату и продолжите с того же места.";
    $("#resumeButton").textContent = finished ? "Посмотреть итог" : "Продолжить";
  }
  function showScreen(id) {
    if(id==="homeScreen")safeClose("forecast");
    if(!$("#"+id).classList.contains("hidden"))return;
    ["homeScreen", "lobbyScreen", "gameScreen"].forEach(screenId => {
      $("#" + screenId).classList.toggle("hidden", screenId !== id);
    });
    const phaseCard = $("#phaseCard");
    delete phaseCard.dataset.scene;
    delete phaseCard.dataset.finale;
    window.ZemskyMotion.stage(id === "homeScreen" ? $("#homeScreen") : null, "snow");
    window.scrollTo(0, 0);
  }
  function setConnection(text, status) {
    const element = $("#connectionState");
    element.classList.remove("online", "offline");
    if (status) element.classList.add(status);
    $("span", element).textContent = text;
    const ready = status === "online";
    $("#createRoomButton").disabled = !socket || !ready || Boolean(session);
    $("#joinRoomButton").disabled = !socket || !ready || Boolean(session);
    $("#serverHint").textContent = !socket
      ? "Для общих лобби нужен запущенный сервер игры. Откройте сайт по адресу сервера."
      : status === "online"
        ? session ? "Сначала откройте сохранённую комнату или удалите доступ к ней на этом устройстве." : "Комнаты закрытые: войти можно только по приглашению. Ссылка на комнату содержит код доступа."
        : "Связь с сервером восстанавливается. Ваше место и партия сохраняются.";
  }
  function toast(message) {
    const element = $("#toast");
    element.textContent = message;
    element.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => element.classList.remove("show"), 2500);
  }
  function request(eventName, payload, onSuccess) {
    if (!socket || !socket.connected) { toast("Нет связи с игровым сервером."); return; }
    const id = ++requestSequence;
    let completed = false;
    const timer = setTimeout(() => {
      if (completed) return;
      completed = true;
      toast("Сервер не ответил. Проверьте соединение и попробуйте ещё раз.");
    }, 9000);
    socket.emit(eventName, payload, response => {
      if (completed) return;
      completed = true; clearTimeout(timer);
      if (!response || !response.ok) { toast(response?.message || "Не удалось выполнить действие."); return; }
      if (typeof onSuccess === "function") onSuccess(response);
    });
    return id;
  }
  function receiveRoom(room) {
    if (solo()) return;
    safeClose("entry");
    currentRoom = room;
    if (session) {
      session.phase = room.phase;
      session.code = room.code;
      storeSession();
    }
    render();
  }
  function acceptSession(response) {
    myId = response.playerId || session?.playerId || myId;
    session = { code: response.room.code, token: response.token || session?.token, playerId: myId, phase: response.room.phase };
    storeSession();
    receiveRoom(response.room);
    toast(response.room.phase === "finished" ? "Завершённая партия восстановлена." : "Вы вернулись в комнату.");
  }
  function displayError(message) { if($("#entry").open) $("#entryError").textContent=message; toast(message || "Произошла ошибка."); }

  function startCreate() {
    if (session) { toast("Сначала откройте сохранённую комнату или удалите её доступ."); return; }
    const name = $("#playerName").value.trim() || "Игрок";
    request("room:create", { name }, acceptSession);
  }
  function startJoin() {
    if (session) { toast("Сначала откройте сохранённую комнату или удалите её доступ."); return; }
    const name = $("#playerName").value.trim() || "Игрок";
    const code = $("#roomCodeInput").value.trim().toUpperCase();
    if (code.length !== 8) { displayError("Код лобби состоит из восьми символов."); $("#roomCodeInput").focus(); return; }
    request("room:join", { name, code }, acceptSession);
  }
  function resumeSession() {
    if (!session) return;
    request("room:reconnect", { code: session.code, token: session.token }, acceptSession);
  }
  function forgetSession() {
    if (!session) return;
    const oldSession = { ...session };
    const forget = () => {
      session = null; myId = null; currentRoom = null; storeSession();
      $("#playerName").value = "";
      toast("Сохранённый доступ удалён с этого устройства.");
    };
    if (socket?.connected) {
      request("room:reconnect", { code: oldSession.code, token: oldSession.token }, response => {
        myId = response.playerId;
        currentRoom = response.room;
        socket.emit("room:leave", {}, () => forget());
      });
    } else {
      forget();
      toast("Доступ удалён. Если вы были в лобби, место освободится после срока ожидания.");
    }
  }
  function sendReady(ready) {
    request("lobby:ready", { ready }, () => {});
  }
  function startGame() {
    request("lobby:start", {}, () => toast("Партия началась."));
  }
  function leaveRoom() {
    if (!currentRoom) return;
    request("room:leave", {}, response => {
      if (response.activeGame) {
        currentRoom = null;
        if (session) { session.phase = "game"; storeSession(); }
        showScreen("homeScreen");
        toast("Вы вышли. Ведущий подхватит вашу роль; вы можете вернуться по сохранённому доступу.");
      } else {
        clearSession();
        toast("Вы вышли из комнаты.");
      }
    });
  }
  function closeRoom() {
    request("room:close", {}, () => {
      clearSession();
      toast("Комната закрыта для всех участников.");
    });
  }
  function eventChoice(index) {
    request("game:event-choice", { index }, () => {});
  }
  function roleAction(roleKey, actionId) {
    request("game:action", { roleKey, actionId }, () => {});
  }
  function readyForNext(ready) {
    if(solo()){R.finishIntermission(currentRoom.game);practiceTurn();return;}
    request("game:intermission-ready", { ready }, () => {});
  }
  function forceContinue() {
    request("game:intermission-force", {}, () => toast("Переходим дальше."));
  }
  function rematch() {
    if(solo()){ $("#practice").click();return; }
    request("game:rematch", {}, () => toast("Комната снова ждёт игроков."));
  }

  function currentPlayer() { return currentRoom?.players.find(player => player.id === myId) || null; }
  function isHost() { return Boolean(currentRoom && currentRoom.hostId === myId); }
  function inviteUrl() {
    return window.location.origin + window.location.pathname + "?room=" + encodeURIComponent(currentRoom?.code || "");
  }
  async function copyInvite() {
    if (!currentRoom) return;
    const value = inviteUrl();
    try {
      await navigator.clipboard.writeText(value);
      toast("Ссылка на лобби скопирована.");
    } catch {
      const input = document.createElement("textarea");
      input.value = value; input.setAttribute("readonly", ""); input.className = "copy-helper";
      document.body.appendChild(input); input.select();
      const ok = document.execCommand("copy"); input.remove();
      toast(ok ? "Ссылка на лобби скопирована." : "Скопируйте ссылку вручную: " + value);
    }
  }
  function downloadLog() {
    if (!currentRoom?.game) { toast("Журнал появится после начала партии."); return; }
    const game = currentRoom.game;
    const lines = [
      "ЗЕМСКИЙ КРУГ — ЖУРНАЛ ПАРТИИ",
      "Комната: " + currentRoom.code,
      "Игроки: " + currentRoom.players.map(p => p.name).join(", "),
      ""
    ];
    game.log.forEach(item => lines.push("Раунд " + item.round + " · " + item.title + "\n" + item.text));
    lines.push("", "Итоговые шкалы:",
      "Запасы: " + game.tracks.supplies, "Поддержка: " + game.tracks.support,
      "Согласие: " + game.tracks.unity, "Угроза: " + game.tracks.threat);
    if (game.phase === "finished") lines.push("", game.won ? "ПОБЕДА" : "ПОРАЖЕНИЕ", game.resultReason);
    const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "Земский-круг-журнал-" + currentRoom.code + ".txt";
    document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
  }
  function openDialog(id) { const dialog = $("#" + id); if (dialog && !dialog.open) dialog.showModal(); }
  function confirm(title, text, label, callback) {
    $("#confirmTitle").textContent = title;
    $("#confirmText").textContent = text;
    $("#confirmActionButton").textContent = label;
    confirmCallback = callback;
    openDialog("confirmDialog");
  }
  function safeClose(id) { const dialog = $("#" + id); if (dialog?.open) dialog.close(); }

  function render() {
    if (!currentRoom) { showScreen("homeScreen"); return; }
    if (currentRoom.phase === "lobby") { showScreen("lobbyScreen"); renderLobby(); }
    else { showScreen("gameScreen"); renderGame(); }
  }
  function renderLobby() {
    const room = currentRoom;
    const me = currentPlayer();
    const host = isHost();
    $("#inviteCode").textContent = room.code;
    $("#miniCode").textContent = room.code;
    $("#inviteUrl").textContent = inviteUrl();
    $("#playerCountLabel").textContent = "Игроки · " + room.players.length + "/4";
    const allReady = room.players.length >= 2 && room.players.every(player => player.connected && player.ready);
    $("#lobbyStatus").textContent = allReady ? "Все готовы" : room.players.length >= 4 ? "Лобби заполнено" : "Ждём игроков";
    $("#lobbyPlayers").innerHTML = room.players.map(player => {
      const meta = [player.isHost ? "ведущий" : "участник", player.id === myId ? "вы" : ""].filter(Boolean).join(" · ");
      const status = player.connected ? (player.ready ? "Готов" : "Ожидает") : "Нет связи";
      const canKick = host && player.id !== myId;
      return '<div class="player-row"><div class="player-info"><span class="player-avatar">' +
        escapeHTML(player.name.trim().slice(0,1).toUpperCase() || "?") + '</span><span class="player-details"><span class="player-name">' +
        escapeHTML(player.name) + '</span><span class="player-meta">' + escapeHTML(meta) + '</span></span></div>' +
        '<span class="player-tools"><span class="player-status ' + (player.connected ? "" : "offline") + '">' + status + '</span>' +
        (canKick ? '<button type="button" class="kick-button" data-kick="' + escapeHTML(player.id) + '">Удалить</button>' : "") +
        '</span></div>';
    }).join("");
    let buttons = "";
    if (!host) buttons += '<button class="button button-primary" id="lobbyReadyButton" type="button">' + (me?.ready ? "Снять готовность" : "Я готов(а)") + '</button>';
    else buttons += '<button class="button button-secondary" type="button" disabled>Вы — ведущий</button>';
    if (host) buttons += '<button class="button button-primary" id="lobbyStartButton" type="button" ' + (allReady ? "" : "disabled") + '>Начать партию</button>';
    if (host) buttons += '<button class="button button-quiet" id="lobbyCloseButton" type="button">Закрыть комнату</button>';
    $("#lobbyActions").innerHTML = buttons;
    $("#lobbyNote").textContent = host
      ? allReady ? "Все подключены и готовы. Можно начинать партию." : "Нужно минимум два игрока. Дождитесь подключения и отметки «Готов» от каждого."
      : "Когда вы готовы, отметьтесь. Начать партию сможет ведущий после готовности всей команды.";
    $("#lobbyLeaveButton").textContent = host ? "Выйти и передать ведущего" : "Выйти из лобби";
  }

  function effectText(effect) {
    const names = { supplies: "запаса", support: "поддержки", unity: "согласия", threat: "угрозы" };
    return Object.entries(effect || {}).map(([key, amount]) => (amount > 0 ? "+" : "−") + Math.abs(amount) + " " + names[key]).join(" · ") || "без изменений";
  }
  function actionLesson(action) {
    const lessons = {
      gather: "Обмениваете запас на поддержку городов — полезно, если припасов достаточно для похода.",
      council: "Снижает угрозу и укрепляет согласие, но не продвигает отряд по маршруту.",
      wagon: "Пополняет обоз. Запасы нужны для движения и содержания лагеря.",
      levy: "Даёт больше припасов, чем обычный сбор, но ослабляет доверие городов.",
      march: "Продвигает отряд быстрее, но тратит запасы и повышает угрозу.",
      carefulMarch: "Тратит больше запасов, зато не увеличивает угрозу.",
      guard: "Помогает переждать опасность: угроза ниже, согласие выше, маршрут без изменений.",
      secure: "Стабилизирует подступы к Москве: уменьшает угрозу и возвращает поддержку.",
      reserve: "Пополняет запасы ценой роста угрозы — это подготовка, а не бесплатный бонус.",
      mediate: "Укрепляет согласие без расхода запасов; особенно полезно перед финальным решением.",
      letters: "Укрепляет поддержку и согласие, но отправка грамот стоит одного запаса.",
      sobor: "Последний шаг маршрута. Нужны поддержка и согласие не ниже 4 и достаточный запас."
    };
    return lessons[action.id] || "Сравните пользу и цену с текущими шкалами и целью команды.";
  }
  function upkeepLesson(game) {
    const cost=R.upkeepCost(game);
    const finalReserve = R.chapterFor(game) ? 3 : 2;
    const needed = cost + (game.round === 6 ? finalReserve : 0);
    return "Расход лагеря при текущей угрозе — "+cost+"."+(game.tracks.threat>=4?" Включён ещё 1 запас на охрану.":"")+
      (game.debt ? " Выплата долга — " + game.debt + "." : "") +
      (game.round === 6 ? " До списания нужно " + needed + ", чтобы оставить " + finalReserve + " для победы." : "") +
      (game.tracks.supplies<needed?" Не хватает ещё "+(needed-game.tracks.supplies)+".":"");
  }
  function renderRoute(game) {
    $("#routeList").innerHTML = window.ZemskyRules.ROUTE.map((stop, index) => {
      const cls = index < game.place ? "passed" : index === game.place ? "current" : "";
      return '<li class="route-stop ' + cls + '"><button class="route-dot" data-stop="' + index + '" aria-label="' + escapeHTML(stop.name) + '">' + (index < game.place ? "✓" : (index + 1)) + '</button><span><span class="route-name">' +
        escapeHTML(stop.name) + '</span><span class="route-date">' + escapeHTML(stop.date) + '</span></span></li>';
    }).join("");
    $("#routeHint").textContent = window.ZemskyRules.ROUTE[game.place]?.hint || "";
  }
  function renderTracks(game) {
    const campaign = R.chapterFor(game);
    const tracks = [
      { key: "supplies", title: "Запасы", detail: "2 — минимум для Собора · 3 — безопасный марш", icon: "◈", marks: [{ value: 2, label: "Финал" }, { value: 3, label: "Марш" }] },
      { key: "support", title: "Поддержка", detail: "Для Земского собора нужно не меньше 4", icon: "⌂", marks: [{ value: 4, label: "Собор" }] },
      { key: "unity", title: "Согласие", detail: "Для Земского собора нужно не меньше 4", icon: "◎", marks: [{ value: 4, label: "Собор" }] },
      { key: "threat", title: "Угроза", detail: "4 — опасная зона · 6 — поражение", icon: "⚑", marks: [{ value: 4, label: "Опасно" }, { value: 6, label: "Поражение" }] }
    ];
    if (campaign) {
      tracks[0].detail = "2 — быстрый марш · 3 — обход и минимум после финальных расходов";
      tracks[0].marks[0].label = "Быстрый марш";
      tracks[0].marks[1].label = "Обход и финальный остаток";
      for (const track of tracks.slice(1,3)) {
        track.detail = "5 — минимум для Земского собора";
        track.marks[0].value = 5;
      }
      tracks[3].detail = "До 3 — для Собора · 4 — охрана дороже · 6 — поражение";
      tracks[3].marks.unshift({value:3,label:"Предел для Собора"});
    }
    $("#trackList").innerHTML = tracks.map(track => {
      const max = window.ZemskyRules.MAX[track.key], value = game.tracks[track.key];
      return '<div class="track-row"><div class="track-top"><span class="track-label">' + track.icon + '　' + track.title +
        '</span><span class="track-value">' + value + '<small> / ' + max + '</small></span></div><div class="track-bar" role="meter" aria-label="' +
        track.title + '" aria-valuemin="0" aria-valuemax="' + max + '" aria-valuenow="' + value + '"><div class="track-fill ' +
        track.key + '" data-value="' + value + '"></div>' + track.marks.map(mark => '<span class="track-mark ' + track.key + ' threshold-' + mark.value + '" title="' + mark.label + ': ' + mark.value + '"></span>').join("") +
        '</div><div class="track-foot">' + track.detail + '</div></div>';
    }).join("");
  }
  function ownerForRole(game, roleIndex) {
    const playerId = game.playerOrder[(roleIndex + game.round - 1) % game.playerOrder.length];
    return currentRoom.players.find(player => player.id === playerId) || { id: playerId, name: "Игрок", connected: false, left: false };
  }
  function canControlActor() {
    const actor = currentRoom?.currentActor;
    return Boolean(actor && (actor.playerId === myId || (isHost() && actor.canTakeover)));
  }
  function waitingMessage() {
    const actor = currentRoom.currentActor;
    if (!actor) return "";
    if (canControlActor()) {
      if (actor.playerId !== myId) return "Игрок " + actor.name + " не в сети больше двух минут. Ведущий может выбрать за него.";
      return actor.kind === "event" ? "Ваш выбор: решите, как команда ответит на событие." : "Ваш ход: роль «" + actor.roleName + "» выбирает действие.";
    }
    if (!actor.connected && !actor.left) return "Ждём, когда " + actor.name + " вернётся. Через две минуты ведущий сможет продолжить за него.";
    if (actor.left) return "Игрок " + actor.name + " вышел. Ведущий продолжит этот ход за него.";
    return "Ждём решения игрока " + actor.name + (actor.roleName ? " · роль «" + actor.roleName + "»." : ".");
  }
  function roleName(key) {
    return R.ROLES.find(role => role.key === key)?.name || "";
  }

  function openingLabel(opening) {
    return roleName(opening.role) + " · " + opening.title;
  }

  function renderChoices(event, allowed) {
    return event.choices.map((choice, index) => {
      const opening = choice.opening
        ? '<span class="choice-opening"><small>Откроется особый ход</small>' + escapeHTML(openingLabel(choice.opening)) + '</span>'
        : "";
      return '<button type="button" class="choice-button" data-choice="' + index + '" ' + (allowed ? "" : "disabled") +
        '><b>' + escapeHTML(choice.title) + '</b><span>' + escapeHTML(choice.result) + '</span><strong>' +
        escapeHTML(effectText(choice.effect)) + '</strong>' + opening + '</button>';
    }).join("");
  }

  function renderActions(game, actor, allowed) {
    return R.actionsFor(game, actor.roleKey).map(action => {
      const requirement = action.requirement ||
        (action.id === "sobor" ? "Нужны 2 запаса, по 4 поддержки и согласия." : "Не хватает запасов.");
      const extra = [
        action.placeTo !== undefined ? "Переход к пункту «" + R.ROUTE[action.placeTo].name + "»" : "",
        action.charter ? "Грамота" : "",
        action.cancelDebt ? "Долг списан" : ""
      ].filter(Boolean).join(" · ");
      return '<button type="button" class="choice-button' + (action.special ? " special-choice" : "") +
        '" data-role="' + actor.roleKey + '" data-action="' + action.id + '" ' + (allowed && action.can ? "" : "disabled") + '>' +
        (action.special ? '<small>Особый ход этой главы</small>' : '') +
        '<b>' + escapeHTML(action.title) + '</b><span>' + escapeHTML(R.chapterFor(game) ? action.text : actionLesson(action)) +
        '</span><strong>' + escapeHTML(action.note + (extra ? " · " + extra : "")) + '</strong>' +
        (action.can ? "" : '<span class="choice-requirement">' + escapeHTML(requirement) + '</span>') + '</button>';
    }).join("");
  }

  function chronicleControls(game) {
    const players = currentRoom.players.filter(player => player.connected && !player.left);
    const readyIds = game.readyIds || [];
    const meReady = readyIds.includes(myId);
    const label = game.round === 6 ? "Узнать исход кампании" : "Открыть следующую главу";
    const playersReady = players.map(player => (readyIds.includes(player.id) ? "✓ " : "○ ") + player.name).join(" · ");
    return '<button type="button" class="button button-primary" data-intermission-ready="' + !meReady + '">' +
      (meReady ? "Жду остальных · отменить готовность" : label) + '</button>' +
      (!solo() && isHost() && !currentRoom.allConnectedReady
        ? '<button type="button" class="button button-secondary" data-force-continue="true">Продолжить без ожидания</button>' : '') +
      (!solo() ? '<p class="scene-ready">' + escapeHTML(playersReady) + '</p>' : '');
  }

  function sceneArt(tone) {
    return '<div class="scene-visual scene-' + tone + '" aria-hidden="true"><div class="scene-picture"></div><div class="scene-shade"></div></div>';
  }

  function renderChronicle(card, game) {
    const fact = game.intermissionFact || R.BETWEEN_ROUND_FACTS[game.round - 1];
    const settled = JSON.parse(JSON.stringify(game));
    R.finishIntermission(settled);
    const choice = game.eventChoice?.title;
    const chapterReport = settled.chapterReport || (settled.finished ? settled.resultReason : "");
    const shortage = game.edition === 3 && game.tracks.supplies < R.upkeepCost(game)
      ? "Припасов не хватило. " + (settled.finished ? settled.resultReason : "Если это повторится в следующей главе, обоз распадётся.")
      : "";
    const tone = ["dawn", "storm", "council", "storm", "council", "dawn"][game.round - 1];
    card.innerHTML = sceneArt(tone) + '<div class="scene-body"><div class="scene-kind">Хроника · глава ' + game.round + ' из 6</div>' +
      '<h2 tabindex="-1">' + escapeHTML(fact.title) + '</h2><p class="scene-story">' + escapeHTML(fact.text) + '</p>' +
      '<p class="scene-source">' + escapeHTML(fact.source) + '</p><div class="scene-recap"><b>Ваша партия</b>' +
      (choice ? '<p>Совет выбрал «' + escapeHTML(choice) + '».</p>' : '') +
      '<p>Расходы лагеря — ' + R.upkeepCost(game) + '. Остаётся запасов — ' + settled.tracks.supplies + '.</p>' +
      (chapterReport ? '<p>' + escapeHTML(chapterReport) + '</p>' : '') +
      (shortage ? '<p class="scene-warning">' + escapeHTML(shortage) + '</p>' : '') +
      '</div><div id="chronicleControls" class="scene-controls"></div></div>';
    return tone;
  }

  function renderEnding(card, game) {
    const ending = R.endingFor(game);
    const scores = [
      ["Запасы", game.tracks.supplies], ["Поддержка", game.tracks.support],
      ["Согласие", game.tracks.unity], ["Угроза", game.tracks.threat]
    ];
    if (R.chapterFor(game)) scores.push(["Грамоты", game.charters + " / 2"]);
    card.innerHTML = sceneArt(ending.tone) +
      '<div class="scene-body"><div class="scene-kind">' + (game.won ? "Победа" : "Поражение") + ' · глава ' + game.round + ' из 6</div>' +
      '<h2 tabindex="-1">' + escapeHTML(ending.title) + '</h2><p class="scene-story">' + escapeHTML(ending.story) + '</p>' +
      '<div class="scene-recap"><b>Что решило исход</b><p>' + escapeHTML(game.resultReason) + '</p>' +
      (game.lastDecision ? '<p>Последний ход — «' + escapeHTML(game.lastDecision) + '».</p>' : '') + '</div>' +
      '<dl class="scene-scores">' + scores.map(([label, value]) =>
        '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>').join("") + '</dl><div class="scene-controls">' +
      '<button type="button" class="button button-primary" id="rematchButton">Начать заново</button>' +
        '<button type="button" class="button button-secondary" data-download-log="true">Скачать журнал</button></div></div>';
    return ending.tone;
  }

  function updateScene(game) {
    const card = $("#phaseCard");
    const key = [currentRoom.code, game.createdAt, game.round, game.phase].join("/");
    if (card.dataset.scene !== key) {
      card.dataset.scene = key;
      const tone = game.phase === "intermission" ? renderChronicle(card, game) : renderEnding(card, game);
      if (game.finished) card.dataset.finale = game.won ? "victory" : tone;
      window.ZemskyMotion.stage($(".scene-visual", card), tone);
      window.scrollTo(0, 0);
      $("h2", card)?.focus({preventScroll:true});
    }
    $("#rematchButton")?.classList.toggle("hidden", !isHost());
    const controls = $("#chronicleControls");
    if (game.phase === "intermission" && controls) {
      const html = chronicleControls(game);
      if (controls.dataset.state !== html) {
        const hadFocus = controls.contains(document.activeElement);
        controls.innerHTML = html;
        controls.dataset.state = html;
        if (hadFocus) $("button", controls)?.focus({preventScroll:true});
      }
    }
  }



  function renderPhase(game) {
    const card = $("#phaseCard");
    const isScene = game.phase === "intermission" || game.phase === "finished";
    $("#gameScreen").classList.toggle("story-mode", isScene);
    if (isScene) {
      updateScene(game);
      return;
    }
    const arriving = Boolean(card.dataset.scene);
    if (arriving) {
      delete card.dataset.scene;
      delete card.dataset.finale;
      window.ZemskyMotion.stage(null);
      window.scrollTo(0, 0);
    }
    card.classList.toggle("turn-arrival", arriving);

    const allowed = canControlActor();
    if (game.phase === "event") {
      const event = R.eventFor(game);
      const prompt = game.edition === 3
        ? "Выберите, кого поддержать. Решение даст особый ход одной роли до конца главы."
        : "Откройте вариант, чтобы увидеть прогноз. До подтверждения можно передумать.";
      card.innerHTML = '<div class="phase-kicker">Событие раунда ' + game.round + '</div><h2 tabindex="-1">' +
        escapeHTML(R.chapterFor(game) ? "Решение совета" : event.title) +
        '</h2><p>' + escapeHTML(event.fact) + '</p><p class="learning-note">' + prompt + '</p><div class="choice-grid">' +
        renderChoices(event, allowed) + '</div>';
    } else if (game.phase === "actions") {
      const actor = currentRoom.currentActor;
      if (!actor) return;
      const opening = R.currentOpportunity(game);
      const specialAvailable = opening && !game.actionsDone[opening.role];
      card.innerHTML = '<div class="phase-kicker">Совет четырёх ролей · раунд ' + game.round +
        '</div><h2>Ход роли «' + escapeHTML(actor.roleName) + '»</h2>' +
        (specialAvailable ? '<p class="learning-note"><b>Решение совета открыло ход</b><br>' + escapeHTML(openingLabel(opening)) + '</p>' : '') +
        '<div class="choice-grid">' + renderActions(game, actor, allowed) + '</div><p class="phase-note">' +
        escapeHTML(upkeepLesson(game)) + '</p><div class="phase-wait">' + escapeHTML(waitingMessage()) + '</div>';
    }
    if (arriving) $("h2", card)?.focus({preventScroll:true});
  }
  function renderRoles(game) {
    const definitions = window.ZemskyRules.ROLES;
    const phaseActive = game.phase === "actions";
    $("#roleGrid").innerHTML = definitions.map((role, index) => {
      const owner = ownerForRole(game, index);
      const done = Boolean(game.actionsDone?.[role.key]);
      const actor = currentRoom.currentActor;
      const active = phaseActive && actor?.roleKey === role.key;
      const takeover = active && canControlActor() && actor.playerId !== myId;
      const canAct = active && canControlActor();
      let status = done ? "Действие выполнено" :
        active ? (takeover ? "Ведущий выбирает за отключившегося игрока" : canAct ? "Ваш ход — выберите действие" : "Ожидается решение участника") :
        phaseActive ? "Ожидает своей очереди" : game.phase === "intermission" ? "Раунд завершён" : game.phase === "finished" ? "Партия завершена" : "Действия откроются после события";
      return '<article class="role-card ' + (active ? "active " : "") + (done ? "done " : "") + (!phaseActive && !done ? "unavailable" : "") + '">' +
        '<div class="role-title-row"><span class="role-icon" aria-hidden="true">' + role.icon + '</span><h3>' + escapeHTML(role.name) + '</h3></div>' +
        '<p class="role-owner">' + escapeHTML(owner.name) + (!solo() && owner.id === myId ? " · вы" : "") +
        (owner.connected ? "" : " · нет связи") + " — " + escapeHTML(role.description) + '</p>' +
        '<div class="role-status">' + escapeHTML(status) + '</div></article>';
    }).join("");
  }
  function renderLog(game) {
    const entries = (game.log || []).slice(-9).reverse();
    $("#logList").innerHTML = entries.length ? entries.map(entry =>
      '<div class="log-entry"><b>Раунд ' + entry.round + " · " + escapeHTML(entry.title) + '</b>' + escapeHTML(entry.text) + '</div>'
    ).join("") : '<div class="empty-log">Здесь появятся решения команды.</div>';
  }
  function renderChapter(game) {
    const chapter = R.chapterFor(game);
    $("#chapterDesk").classList.toggle("hidden", !chapter);
    if (!chapter) {
      $("#campaignTitle").textContent = "Путь ополчения";
      return;
    }
    $("#campaignTitle").textContent = chapter.name;
    $("#chapterTrail").innerHTML = R.CHAPTERS.map((item,index) =>
      '<li class="'+(index+1<game.round?"passed":index+1===game.round?"current":"")+'"><span>'+(index+1)+'</span>'+escapeHTML(item.name)+'</li>').join("");
    const after = {...game.tracks, supplies:Math.max(0, game.tracks.supplies-R.upkeepCost(game))};
    const gaps = R.chapterGaps(game, after);
    const progress = game.finished ? (game.won ? "Собор состоялся" : "Кампания завершена") : gaps.length ? "Ещё нужно: "+gaps.join(" · ") : "Сегодняшняя цель выполнима при текущих шкалах";
    $("#chapterBrief").innerHTML = '<div><b>'+escapeHTML(chapter.goal)+'</b><p>'+escapeHTML(progress)+'</p></div>'+
      '<div class="ledgers"><span>Грамоты <b>'+game.charters+' / 2</b></span><span>Расход в этом раунде <b>'+ (game.finished ? "—" : R.upkeepCost(game))+'</b></span>' +
      (game.nextDebt ? '<span>Долг на следующий раунд <b>'+game.nextDebt+'</b></span>' : '')+'</div>';
    const report = game.chapterReport;
    $("#chapterReport").textContent = report && !game.finished ? "Прошлая глава · " + report : "";
  }
  function renderGame() {
    const room = currentRoom, game = room.game;
    if (!game) { render(); return; }
    renderChapter(game);
    $(".room-mini").classList.toggle("hidden",solo());
    $("#roomBadge").textContent = solo() ? "Тренировка · все роли ваши" : "Лобби " + room.code + (isHost() ? " · ведущий" : "");
    $("#gameCloseButton").classList.toggle("hidden", solo() || !isHost());
    $("#miniCode").textContent = room.code;
    $("#roundNumber").textContent = game.round;
    const banner = $("#turnBanner");
    banner.classList.toggle("waiting", Boolean(room.currentActor && room.currentActor.playerId !== myId));
    banner.innerHTML = game.phase === "finished"
      ? "<strong>Партия завершена.</strong> Итог и журнал доступны всем участникам."
      : game.phase === "intermission"
        ? "<strong>Между раундами.</strong> Прочитайте историческую вставку и отметьтесь, когда будете готовы продолжить."
        : "<strong>Текущая очередь.</strong> " + escapeHTML(waitingMessage());
    if(!room.currentActor || !canControlActor())safeClose("forecast");
    renderRoute(game); renderTracks(game); renderPhase(game); renderRoles(game); renderLog(game);
  }

  function handleConfirmedAction(action) {
    safeClose("confirmDialog");
    if (typeof action === "function") action();
  }

  if (socket) {
    socket.on("connect", () => {
      setConnection("Связь установлена", "online");
      updateResumeCard();
    });
    socket.on("disconnect", () => setConnection("Связь прервана · переподключаемся", "offline"));
    socket.on("connect_error", () => setConnection("Не удалось подключиться", "offline"));
    socket.on("room:state", room => receiveRoom(room));
    socket.on("app:error", payload => displayError(payload?.message));
    socket.on("room:closed", payload => {
      clearSession();
      displayError(payload?.message || "Комната закрыта.");
    });
    socket.on("room:kicked", payload => {
      clearSession();
      displayError(payload?.message || "Вас удалили из лобби.");
    });
  } else {
    setConnection("Откройте сайт через сервер игры", "offline");
  }

  $("#createRoomButton").addEventListener("click", startCreate);
  $("#joinRoomButton").addEventListener("click", startJoin);
  $("#roomCodeInput").addEventListener("input", event => {
    event.target.value = event.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "").slice(0,8);
  });
  $("#roomCodeInput").addEventListener("keydown", event => { if (event.key === "Enter") startJoin(); });
  $("#resumeButton").addEventListener("click", resumeSession);
  $("#forgetButton").addEventListener("click", () => confirm(
    "Удалить сохранённый доступ?",
    "Вы выйдете из комнаты, если сервер доступен. Если связи нет, сохранённый код удалится с этого устройства, а место освободится после срока ожидания.",
    "Удалить доступ",
    forgetSession
  ));
  $("#copyInviteButton").addEventListener("click", copyInvite);
  $("#miniCopyButton").addEventListener("click", copyInvite);
  $("#lobbyLeaveButton").addEventListener("click", () => confirm(
    "Выйти из лобби?",
    isHost() ? "Ведущим автоматически станет другой подключённый участник." : "Ваше место освободится, и ведущий сможет начать без вас.",
    "Выйти",
    leaveRoom
  ));
  $("#gameLeaveButton").addEventListener("click", () => solo() ? confirm("Завершить тренировку?", "Тренировка не сохраняется. Ваша сетевая партия останется доступна.", "Выйти", exitPractice) : confirm(
    "Выйти из партии?",
    "Ваше место останется в партии, а ведущий сможет выбрать за вашу роль. При желании вы сможете вернуться по той же ссылке.",
    "Выйти",
    leaveRoom
  ));
  $("#gameCloseButton").addEventListener("click", () => confirm(
    "Закрыть комнату для всех?",
    "Партия и сохранение комнаты будут удалены с сервера. Участники выйдут из комнаты.",
    "Закрыть комнату",
    closeRoom
  ));
  $("#downloadLogButton").addEventListener("click", downloadLog);
  $("#confirmActionButton").addEventListener("click", () => handleConfirmedAction(confirmCallback));
  document.addEventListener("click", event => {
    const open = event.target.closest("[data-open-dialog]");
    if (open) openDialog(open.dataset.openDialog);
    const close = event.target.closest("[data-close-dialog]");
    if (close) $("#" + close.dataset.closeDialog)?.close();
    const ready = event.target.closest("[data-intermission-ready]");
    if (ready) readyForNext(ready.dataset.intermissionReady === "true");
    const force = event.target.closest("[data-force-continue]");
    if (force) confirm("Продолжить без остальных?", "Не все подключённые игроки отметились. Раунд будет завершён и появится следующее событие.", "Продолжить", forceContinue);
    const choice = event.target.closest("[data-choice]");
    const stop = event.target.closest("[data-stop]");
    if(stop)story(Number(stop.dataset.stop));
    if (choice) forecast(Number(choice.dataset.choice));
    const action = event.target.closest("[data-role][data-action]");
    if (action) forecast(null,action.dataset.role, action.dataset.action);
    const kick = event.target.closest("[data-kick]");
    if (kick) confirm("Удалить игрока?", "Участник будет выведен из комнаты, а его место освободится.", "Удалить", () => request("lobby:kick", { playerId: kick.dataset.kick }, () => {}));
    const download = event.target.closest("[data-download-log]");
    if (download) downloadLog();
    if (event.target.id === "lobbyReadyButton") sendReady(!currentPlayer()?.ready);
    if (event.target.id === "lobbyStartButton") startGame();
    if (event.target.id === "lobbyCloseButton") confirm("Закрыть комнату для всех?", "Все участники выйдут, а приглашение перестанет работать.", "Закрыть комнату", closeRoom);
    if (event.target.id === "rematchButton" && solo()) rematch();
    else if (event.target.id === "rematchButton") confirm("Открыть новую партию?", "Текущая история останется в журнале этой комнаты до начала следующей партии.", "Новая партия", rematch);
  });

  const roomFromLink = new URLSearchParams(window.location.search).get("room");
  if (roomFromLink) enter(true);
  if (roomFromLink) $("#roomCodeInput").value = roomFromLink.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "").slice(0,8);
  let savedName = "";
  try { savedName = localStorage.getItem("zemsky-circle-player-name") || ""; } catch {}
  if (savedName) $("#playerName").value = savedName;
  $("#playerName").addEventListener("change", event => {
    try { localStorage.setItem("zemsky-circle-player-name", event.target.value.trim().slice(0,22)); } catch {}
    if (currentRoom && !currentRoom.game) request("room:rename", { name: event.target.value.trim() }, () => {});
  });
  updateResumeCard();
  if (session) {
    $("#createRoomButton").disabled = true;
    $("#joinRoomButton").disabled = true;
  }
})();
