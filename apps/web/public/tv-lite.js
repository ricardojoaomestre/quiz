/* ES5 TV client for older smart-TV browsers. No Next/React runtime. */
(function () {
  var PROTOCOL = 1;
  var roomCode = "";
  var tvKey = "";
  var hostKey = "";
  var socket = null;
  var view = null;
  var statusText = "Pronto";
  var reconnectTimer = null;
  var closed = false;

  function $(id) {
    return document.getElementById(id);
  }

  function query(name) {
    var search = window.location.search.replace(/^\?/, "").split("&");
    for (var i = 0; i < search.length; i++) {
      var parts = search[i].split("=");
      if (decodeURIComponent(parts[0] || "") === name) return decodeURIComponent(parts[1] || "");
    }
    return "";
  }

  function storeGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_err) {
      return null;
    }
  }

  function storeSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_err) {
      return;
    }
  }

  function partyHost() {
    return query("party") || window.location.hostname + ":8787";
  }

  function wsUrl(code) {
    var host = partyHost();
    var secure = window.location.protocol === "https:" || host.indexOf("workers.dev") >= 0;
    return (secure ? "wss://" : "ws://") + host + "/parties/main/" + code;
  }

  function makeCode() {
    var alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    var out = "";
    for (var i = 0; i < 4; i++) out += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    return out;
  }

  function send(obj) {
    if (!socket || socket.readyState !== 1) return;
    obj.v = PROTOCOL;
    socket.send(JSON.stringify(obj));
  }

  function setStatus(text) {
    statusText = text;
    var el = $("status");
    if (el) el.innerHTML = text;
  }

  function connect(code, onOpen) {
    closed = false;
    roomCode = code;
    if (socket) {
      try {
        socket.close();
      } catch (_err) {
        socket = null;
      }
    }
    setStatus("A ligar…");
    socket = new WebSocket(wsUrl(code));
    socket.onopen = function () {
      setStatus("");
      if (onOpen) onOpen();
    };
    socket.onmessage = function (ev) {
      var data;
      try {
        data = JSON.parse(String(ev.data));
      } catch (_err) {
        return;
      }
      if (data.type === "WELCOME") {
        if (data.tvKey) {
          tvKey = data.tvKey;
          storeSet("quiz:tv:" + roomCode, tvKey);
          storeSet("quiz:tv-lite:last", roomCode);
        }
        if (data.hostKey) {
          hostKey = data.hostKey;
          storeSet("quiz:host-preview:" + roomCode, hostKey);
        }
      }
      if (data.type === "STATE") {
        view = data.view;
        if (view && view.hostKey) hostKey = view.hostKey;
        render();
      }
      if (data.type === "ERROR") {
        setStatus(data.message || "Erro");
        if (!tvKey && window.__quizLiteRetry) window.__quizLiteRetry();
      }
    };
    socket.onclose = function () {
      if (closed) return;
      setStatus("A religar…");
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      reconnectTimer = window.setTimeout(function () {
        connect(roomCode, function () {
          send({ type: "HELLO", role: "tv", roomCode: roomCode, tvKey: tvKey });
        });
      }, 1000);
    };
  }

  function startCreate() {
    var attempt = 0;
    function tryOnce() {
      if (attempt > 8) {
        setStatus("Não foi possível criar a sala.");
        return;
      }
      attempt += 1;
      var code = makeCode();
      connect(code, function () {
        send({ type: "CREATE_ROOM", hostPlays: false });
      });
    }
    window.__quizLiteRetry = tryOnce;
    tryOnce();
  }

  function labelType(type) {
    var map = {
      count_objects: "Conta as figuras",
      balance_scales: "Balanças",
      speed_math: "Contas rápidas",
      reaction: "Reflexos",
      memory_sequence: "Memória",
      odd_colour: "Cor diferente",
      estimate_pct: "Estima a percentagem",
      trivia: "Trivia",
    };
    return map[type] || type;
  }

  function playerName(id) {
    if (!view || !view.players) return id;
    for (var i = 0; i < view.players.length; i++) {
      if (view.players[i].id === id) return view.players[i].nickname || id;
    }
    return id;
  }

  function revealText(round) {
    var r = round.reveal || {};
    if (round.type === "speed_math") return (r.expression || "") + " = " + r.answer;
    if (round.type === "count_objects") return "Havia " + r.count;
    if (round.type === "balance_scales") return r.ask + " pesa " + r.answer;
    if (round.type === "odd_colour") return "Quadrado " + (Number(r.oddIndex) + 1);
    if (round.type === "estimate_pct") return r.percent + "%";
    if (round.type === "memory_sequence") return (r.sequence || []).join(" · ");
    if (round.type === "trivia") return "Certa: " + r.correctId;
    if (round.type === "reaction") return "Tempos de reacção";
    return "";
  }

  function render() {
    var root = $("app");
    if (!root) return;
    if (!view) {
      root.innerHTML =
        "<h1>Quiz de festa</h1><p class='prompt'>Carrega em OK no comando para ligar o ecrã.</p>" +
        "<p><button id='start' class='tv-ok' autofocus>Ligar o ecrã</button></p>" +
        "<p class='muted' id='status'>" +
        statusText +
        "</p>";
      $("start").onclick = startCreate;
      $("start").focus();
      return;
    }
    var html = "";
    if (statusText) html += "<div class='banner'>" + statusText + "</div>";
    if (view.phase === "PAUSED") html += "<div class='banner'>Pausa</div>";
    html += "<div class='muted'>Sala</div><div class='code'>" + view.roomCode + "</div>";
    if (view.phase === "LOBBY") {
      html += "<h2>À espera do anfitrião</h2>";
      html += "<p class='prompt'>Entra em " + window.location.host + "/j/" + view.roomCode + "</p>";
      if (view.hostQrVisible && (view.hostKey || hostKey)) {
        html +=
          "<p class='prompt'>Anfitrião: " +
          window.location.host +
          "/h/" +
          view.roomCode +
          "?k=" +
          (view.hostKey || hostKey) +
          "</p>";
      }
    }
    if (view.round && view.phase !== "LOBBY" && view.phase !== "PODIUM") {
      html +=
        "<p class='muted'>Ronda " +
        (view.round.index + 1) +
        "/" +
        view.round.total +
        " · " +
        labelType(view.round.type) +
        "</p>";
      if (view.round.tv && view.phase !== "REVEAL") {
        html += "<p class='prompt'>" + (view.round.tv.prompt || "") + "</p>";
        var data = view.round.tv.data || {};
        if (data.expression) html += "<div class='code'>" + data.expression + "</div>";
        if (data.question) html += "<p class='prompt'>" + data.question + "</p>";
      }
      if (view.phase === "REVEAL") {
        html += "<h2>Resposta</h2><p class='code'>" + revealText(view.round) + "</p>";
        html += "<ul class='podium'>";
        var deltas = view.round.deltas || [];
        for (var d = 0; d < deltas.length; d++) {
          html +=
            "<li>" +
            playerName(deltas[d].playerId) +
            ": +" +
            deltas[d].points +
            " · " +
            (deltas[d].detail || "") +
            "</li>";
        }
        html += "</ul>";
      }
    }
    if (view.phase === "LEADERBOARD" || view.phase === "PODIUM") {
      var players = (view.players || []).slice().sort(function (a, b) {
        return b.score - a.score;
      });
      html += "<ol class='podium'>";
      for (var p = 0; p < players.length; p++) {
        html += "<li>" + players[p].nickname + " — " + players[p].score + "</li>";
      }
      html += "</ol>";
    }
    html += "<div class='tv-players'>";
    var list = view.players || [];
    for (var i = 0; i < list.length; i++) {
      html +=
        "<div class='tv-player" +
        (list[i].connected ? "" : " off") +
        "'><div>" +
        list[i].avatarId +
        "</div><div>" +
        (list[i].nickname || "…") +
        "</div><div>" +
        list[i].score +
        "</div></div>";
    }
    html += "</div>";
    root.innerHTML = html;
  }

  function boot() {
    var last = query("room") || storeGet("quiz:tv-lite:last") || "";
    if (last && last.length === 4) {
      roomCode = last.toUpperCase();
      tvKey = storeGet("quiz:tv:" + roomCode) || "";
      if (tvKey) {
        connect(roomCode, function () {
          send({ type: "HELLO", role: "tv", roomCode: roomCode, tvKey: tvKey });
        });
        return;
      }
    }
    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
