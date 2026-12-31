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
  var tickTimer = null;
  var clockOffset = 0;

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
    return query("party") || window.QUIZ_PARTY_HOST || window.location.hostname + ":8787";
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
      if (data.type === "CLOCK_PONG") {
        clockOffset = data.serverNow - Date.now();
      }
      if (data.type === "WELCOME") {
        clockOffset = data.serverNow - Date.now();
        send({ type: "CLOCK_PING", t0: Date.now() });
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
      if (data.type === "PLAYER_LOCKED_IN" && view && view.round) {
        if (!view.round.lockedIn) view.round.lockedIn = [];
        if (view.round.lockedIn.indexOf(data.playerId) < 0) view.round.lockedIn.push(data.playerId);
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
      count_objects: "Estima a quantidade",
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

  function esc(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function pageOrigin() {
    return window.location.protocol + "//" + window.location.host;
  }

  function mascotColor(avatarId) {
    var color = String(avatarId || "cobalt-none").split("-")[0];
    var map = {
      cobalt: "#3B5BDB",
      coral: "#FF6B6B",
      sunshine: "#FFD43B",
      mint: "#20C997",
      grape: "#845EF7",
      sky: "#38BDF8",
    };
    return map[color] || map.cobalt;
  }

  function mascotHtml(avatarId, title) {
    var fill = mascotColor(avatarId);
    return (
      "<svg viewBox='0 -8 80 104' width='72' height='94' role='img' aria-label='" +
      esc(title || "Personagem") +
      "'>" +
      "<ellipse cx='40' cy='86' rx='18' ry='4' fill='rgba(15,23,42,0.12)'></ellipse>" +
      "<rect x='16' y='10' width='48' height='68' rx='24' fill='" +
      fill +
      "' stroke='rgba(15,23,42,0.12)' stroke-width='1.4'></rect>" +
      "<ellipse cx='31' cy='40' rx='4.2' ry='5.2' fill='#0F172A'></ellipse>" +
      "<ellipse cx='49' cy='40' rx='4.2' ry='5.2' fill='#0F172A'></ellipse>" +
      "<circle cx='32.4' cy='38.4' r='1.3' fill='#fff'></circle>" +
      "<circle cx='50.4' cy='38.4' r='1.3' fill='#fff'></circle>" +
      "<path d='M32 56 Q40 63 48 56' fill='none' stroke='#0F172A' stroke-width='2.2' stroke-linecap='round'></path>" +
      "</svg>"
    );
  }

  function urlLine(prefix, host, path) {
    return (
      "<p class='join-url'>" +
      esc(prefix) +
      " <span class='url-host'>" +
      esc(host) +
      "</span><span class='url-path'>" +
      esc(path) +
      "</span></p>"
    );
  }

  function fitUrlLines() {
    var lines = document.querySelectorAll(".join-url");
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var size = 2.2;
      line.style.fontSize = size + "vw";
      while (size > 1.3 && line.scrollWidth > line.clientWidth + 1) {
        size -= 0.1;
        line.style.fontSize = size + "vw";
      }
    }
  }

  function qrBlock(value, label, big) {
    return (
      "<div class='qr" +
      (big ? " qr-big" : "") +
      "'><img alt='" +
      esc(label) +
      "' src='/api/qr?d=" +
      encodeURIComponent(value) +
      "' width='" +
      (big ? "420" : "280") +
      "' height='" +
      (big ? "420" : "280") +
      "' /><div class='qr-label'>" +
      esc(label) +
      "</div></div>"
    );
  }

  function countSvg(items) {
    var html = "<svg viewBox='0 0 100 100' width='720' height='420'>";
    html += "<rect x='0' y='0' width='100' height='100' fill='#F8FAFC'></rect>";
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      html +=
        "<text x='" +
        item.x +
        "' y='" +
        item.y +
        "' font-size='" +
        item.size +
        "' text-anchor='middle'>" +
        esc(item.emoji) +
        "</text>";
    }
    html += "</svg>";
    return html;
  }

  function scaleSvg(row, highlight) {
    var stroke = highlight ? "#F59F00" : "#94A3B8";
    var html = "<svg viewBox='0 0 120 46' width='760' height='292'>";
    html += "<line x1='16' y1='14' x2='104' y2='14' stroke='" + stroke + "' stroke-width='1.8'></line>";
    html += "<polygon points='60,14 52,30 68,30' fill='" + (highlight ? "#FFD43B" : "#CBD5E1") + "'></polygon>";
    html += "<rect x='4' y='16' width='44' height='22' rx='3' fill='#FFFFFF' stroke='#CBD5E1'></rect>";
    html += "<rect x='72' y='16' width='44' height='22' rx='3' fill='#FFFFFF' stroke='#CBD5E1'></rect>";
    html += panText(row.left || [], 26);
    html += panText(row.right || [], 94);
    html += "</svg>";
    return html;
  }

  function panText(items, x) {
    var perRow = items.length > 6 ? 6 : items.length || 1;
    var size = perRow > 4 ? 5.2 : perRow > 2 ? 6.2 : 7.6;
    var html = "";
    var rowCount = Math.ceil(items.length / perRow) || 1;
    for (var i = 0; i < items.length; i++) {
      var rowIndex = Math.floor(i / perRow);
      var col = i % perRow;
      var rowLen = Math.min(perRow, items.length - rowIndex * perRow);
      var start = x - ((rowLen - 1) * size) / 2;
      var y = rowCount === 1 ? 31 : 26.5 + rowIndex * 7.2;
      html +=
        "<text x='" +
        (start + col * size) +
        "' y='" +
        y +
        "' text-anchor='middle' font-size='" +
        size +
        "'>" +
        esc(items[i]) +
        "</text>";
    }
    return html;
  }

  function colourGrid(size, cells, oddIndex) {
    var cell = Math.floor(60 / size);
    var html = "<svg viewBox='0 0 " + size * cell + " " + size * cell + "' width='360' height='360'>";
    for (var i = 0; i < cells.length; i++) {
      var x = (i % size) * cell;
      var y = Math.floor(i / size) * cell;
      html +=
        "<rect x='" +
        (x + 0.4) +
        "' y='" +
        (y + 0.4) +
        "' width='" +
        (cell - 0.8) +
        "' height='" +
        (cell - 0.8) +
        "' fill='" +
        cells[i] +
        "' stroke='" +
        (oddIndex === i ? "#ffd54f" : "none") +
        "'></rect>";
      html +=
        "<rect x='" +
        (x + cell / 2 - cell / 5) +
        "' y='" +
        (y + cell / 2 - cell / 5) +
        "' width='" +
        cell / 2.5 +
        "' height='" +
        cell / 2.5 +
        "' fill='#fff' stroke='#111'></rect>" +
        "<text x='" +
        (x + cell / 2) +
        "' y='" +
        (y + cell / 2) +
        "' text-anchor='middle' fill='#111' font-size='4'>" +
        (i + 1) +
        "</text>";
    }
    html += "</svg>";
    return html;
  }

  function dotsSvg(dots) {
    var html = "<svg viewBox='0 0 100 100' width='320' height='320'>";
    for (var i = 0; i < dots.length; i++) {
      var x = (i % 10) * 10 + 5;
      var y = Math.floor(i / 10) * 10 + 5;
      html += "<circle cx='" + x + "' cy='" + y + "' r='3.4' fill='" + (dots[i] ? "#3B5BDB" : "#E2E8F0") + "'></circle>";
    }
    html += "</svg>";
    return html;
  }

  function memoryColour(sym) {
    if (sym === "vermelho") return "#E03131";
    if (sym === "azul") return "#3B5BDB";
    if (sym === "verde") return "#2F9E44";
    if (sym === "amarelo") return "#F59F00";
    return "";
  }

  function memoryFrame(round) {
    var data = (round.tv && round.tv.data) || {};
    var sequence = data.sequence || [];
    var symbolMs = data.symbolMs || 1200;
    var gapMs = data.gapMs || 250;
    var attentionMs = data.attentionMs || 3000;
    var playbackMs = data.playbackMs || attentionMs + sequence.length * (symbolMs + gapMs);
    var now = Date.now() + clockOffset;
    if (!round.playbackEndsAt) return { kind: "ready" };
    var elapsed = now - (round.playbackEndsAt - playbackMs);
    if (elapsed < attentionMs) {
      return { kind: "attention", count: Math.max(1, Math.ceil((attentionMs - elapsed) / 1000)) };
    }
    var playElapsed = elapsed - attentionMs;
    var step = symbolMs + gapMs;
    var idx = Math.floor(playElapsed / step);
    if (idx >= sequence.length) return { kind: "answer" };
    var showing = playElapsed - idx * step < symbolMs;
    return { kind: "symbol", symbol: showing ? sequence[idx] || "" : "", showing: showing };
  }

  function challengeHtml(round, reveal) {
    var data = (round.tv && round.tv.data) || {};
    var html = round.type === "trivia" ? "" : "<p class='prompt'>" + esc(round.tv && round.tv.prompt) + "</p>";
    if (round.type === "speed_math") html += "<div class='code'>" + esc(data.expression) + "</div>";
    if (round.type === "count_objects") {
      var hidden = !reveal && view.phase === "ANSWERING" && round.visibleUntil && Date.now() + clockOffset >= round.visibleUntil;
      if (hidden) html += "<p class='prompt'>A imagem desapareceu. Escreve a tua estimativa.</p>";
      else html += countSvg((reveal && round.reveal && round.reveal.items) || data.items || []);
    }
    if (round.type === "balance_scales") {
      var scales = (reveal && round.reveal && round.reveal.scales) || data.scales || [];
      for (var i = 0; i < scales.length; i++) html += scaleSvg(scales[i], false);
      if (reveal && round.reveal && round.reveal.solution) html += scaleSvg(round.reveal.solution, true);
    }
    if (round.type === "odd_colour") {
      html += colourGrid(data.size || 3, data.cells || [], reveal && round.reveal ? round.reveal.oddIndex : -1);
    }
    if (round.type === "estimate_pct") html += dotsSvg(data.dots || []);
    if (round.type === "memory_sequence") {
      if (reveal && round.reveal) {
        html += "<div class='seq-line'>" + esc((round.reveal.sequence || []).join(" · ")) + "</div>";
      } else if (view.phase !== "ANSWERING") {
        html += "<div class='seq-line'>Prepara-te</div>";
      } else {
        var frame = memoryFrame(round);
        if (frame.kind === "attention") {
          html += "<div class='seq-line'>Olhem para a TV! 👀</div><div class='code'>" + frame.count + "</div>";
        } else if (frame.kind === "answer") {
          html += "<div class='seq-line'>Agora responde!</div>";
        } else {
          var colour = memoryColour(frame.symbol);
          if (colour && frame.showing) {
            html +=
              "<div style='width:86vw;height:42vh;margin:12px auto;background:" +
              colour +
              ";border-radius:18px'></div><p class='prompt'>" +
              esc(frame.symbol) +
              "</p>";
          } else {
            html += "<div class='seq-line'>" + esc(frame.showing ? frame.symbol : " ") + "</div>";
          }
        }
      }
    }
    if (round.type === "reaction") {
      var green = round.goAt && Date.now() + clockOffset >= round.goAt;
      html += "<div style='width:280px;height:180px;margin:16px auto;background:" + (green ? "#2e7d32" : "#b71c1c") + "'></div>";
    }
    if (round.type === "trivia") {
      html += "<p class='prompt'>" + esc(data.question) + "</p>";
      var options = data.options || [];
      for (var o = 0; o < options.length; o++) {
        var mark = reveal && round.reveal && round.reveal.correctId === options[o].id ? " ✓" : "";
        html += "<p class='prompt'>" + esc(options[o].id + ". " + options[o].text + mark) + "</p>";
      }
    }
    return html;
  }

  function revealAnswer(round) {
    var r = round.reveal || {};
    if (round.type === "speed_math") return (r.expression || "") + " = " + r.answer;
    if (round.type === "count_objects") return "Havia " + r.count + " " + (r.emoji || "");
    if (round.type === "balance_scales") return (r.askCount || "") + " " + (r.askEmoji || "") + " = " + r.answer + " " + (r.unitEmoji || "");
    if (round.type === "odd_colour") return "Quadrado " + (Number(r.oddIndex) + 1);
    if (round.type === "estimate_pct") return r.percent + "%";
    if (round.type === "memory_sequence") return (r.sequence || []).join(" · ");
    if (round.type === "trivia") return "Certa: " + r.correctId;
    if (round.type === "reaction") return "Tempos de reacção";
    return "";
  }

  function sortedPlayers() {
    return (view.players || []).slice().sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if ((b.lastRoundPoints || 0) !== (a.lastRoundPoints || 0)) return (b.lastRoundPoints || 0) - (a.lastRoundPoints || 0);
      return (a.joinOrder || 0) - (b.joinOrder || 0);
    });
  }

  function render() {
    var root = $("app");
    if (!root) return;
    if (!view) {
      root.innerHTML =
        "<div class='tv-start'><h1>Quiz de festa</h1><p class='prompt'>Carrega em OK no comando para ligar o ecrã.</p>" +
        "<p><button id='start' class='tv-ok' autofocus>Ligar o ecrã</button></p>" +
        "<p class='muted' id='status'>" +
        statusText +
        "</p></div>";
      $("start").onclick = startCreate;
      $("start").focus();
      return;
    }
    var html = "";
    if (statusText) html += "<div class='banner'>" + statusText + "</div>";
    if (view.phase === "PAUSED") html += "<div class='banner'>Pausa</div>";
    if (view.phase === "LOBBY") html += "<div class='muted'>Sala</div><div class='code'>" + view.roomCode + "</div>";
    else html += "<div class='code-badge'>" + view.roomCode + "</div>";
    if (view.phase === "LOBBY") {
      html += "<p><button id='reissue' class='tv-ok'>Novo QR do anfitrião</button></p>";
    }
    if (view.phase === "LOBBY") {
      var joinUrl = pageOrigin() + "/j/" + view.roomCode;
      var hostToken = view.hostKey || hostKey;
      html += "<div class='lobby-lite'><div class='qr-row'>";
      html += qrBlock(joinUrl, "Jogadores", true);
      if (view.hostQrVisible && hostToken) {
        html += qrBlock(pageOrigin() + "/h/" + view.roomCode + "?k=" + hostToken, "Anfitrião (uma vez)", false);
      }
      html += "</div><div class='lobby-copy'>";
      html += "<h2>À espera do anfitrião</h2>";
      html +=
        "<div class='version'>web " + (window.QUIZ_WEB_COMMIT || "desconhecido") +
        " · servidor " + (view.serverCommit || "desconhecido") + "</div>";
      html += urlLine("Entra em", window.location.host, "/j/" + view.roomCode);
      if (view.hostQrVisible && hostToken) {
        html += urlLine("Anfitrião:", window.location.host, "/h/" + view.roomCode + "?k=" + hostToken);
      }
      html += "</div></div>";
    }
    if (view.round && view.phase !== "LOBBY" && view.phase !== "PODIUM") {
      html +=
        "<p class='round-lite'>Ronda " +
        (view.round.index + 1) +
        "/" +
        view.round.total +
        " · " +
        labelType(view.round.type) +
        "</p>";
      if (view.phase === "ROUND_INTRO") {
        var introLeft = view.phaseEndsAt ? Math.max(0, Math.ceil((view.phaseEndsAt - (Date.now() + clockOffset)) / 1000)) : 0;
        html +=
          "<div class='next-up-lite'><p>A seguir</p><h2>" +
          esc(labelType(view.round.type)) +
          "</h2><p class='code-badge'>" +
          introLeft +
          " s</p></div>";
      } else if (view.phase !== "REVEAL" && view.phase !== "LEADERBOARD") html += challengeHtml(view.round, false);
      if (view.phase === "REVEAL") {
        html += "<h2>Resposta</h2><p class='reveal-answer'>" + esc(revealAnswer(view.round)) + "</p>";
        html += challengeHtml(view.round, true);
        html += "<ul class='podium'>";
        var deltas = view.round.deltas || [];
        for (var d = 0; d < deltas.length; d++) {
          html +=
            "<li>" +
            esc(playerName(deltas[d].playerId) + ": +" + deltas[d].points + " · " + (deltas[d].detail || "")) +
            "</li>";
        }
        html += "</ul>";
      }
    }
    if (view.phase === "LEADERBOARD" || view.phase === "PODIUM") {
      var players = sortedPlayers();
      html += "<ol class='podium'>";
      for (var p = 0; p < players.length; p++) {
        html += "<li>" + esc(players[p].nickname + " — " + players[p].score) + "</li>";
      }
      html += "</ol>";
    }
    var showPlayers = view.phase !== "REVEAL" && view.phase !== "LEADERBOARD" && view.phase !== "PODIUM";
    html += showPlayers ? "<div class='tv-players'>" : "";
    var list = showPlayers ? view.players || [] : [];
    for (var i = 0; i < list.length; i++) {
      var locked = view.round && view.round.lockedIn && view.round.lockedIn.indexOf(list[i].id) >= 0;
      html +=
        "<div class='tv-player" +
        (list[i].connected ? "" : " off") +
        (locked ? " locked" : "") +
        "'>" +
        mascotHtml(list[i].avatarId, list[i].nickname) +
        "<div>" +
        esc(list[i].nickname || "…") +
        "</div><div>" +
        list[i].score +
        "</div></div>";
    }
    if (showPlayers) html += "</div>";
    root.innerHTML = html;
    if ($("reissue")) {
      $("reissue").onclick = function () {
        send({ type: "REQUEST_HOST_REISSUE" });
      };
    }
    fitUrlLines();
  }

  function boot() {
    if (!tickTimer) {
      tickTimer = window.setInterval(function () {
        if (
          view &&
          view.round &&
          ((view.phase === "ANSWERING" &&
            (view.round.type === "reaction" || view.round.type === "count_objects" || view.round.type === "memory_sequence")) ||
            view.phase === "ROUND_INTRO")
        ) {
          render();
        }
      }, 100);
    }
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
