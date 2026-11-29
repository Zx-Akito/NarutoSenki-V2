import { DurableObject } from "cloudflare:workers";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "access-control-allow-origin": "*",
};

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: JSON_HEADERS,
  });
}

function send(ws, value) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(typeof value === "string" ? value : JSON.stringify(value));
  }
}

function safeNickname(value) {
  const s = String(value ?? "Player").replace(/[\u0000-\u001f\u007f"]/g, "").trim();
  return s.slice(0, 32) || "Player";
}

function safeHero(value) {
  const hero = String(value ?? "").replace(/["\\u0000-\\u001f\\u007f]/g, "").trim();
  return hero.slice(0, 48);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return json({
        ok: true,
        service: "narutosenki-server",
        websocket: "/ws",
      });
    }

    if (url.pathname !== "/ws") {
      return new Response("NarutoSenki server OK\nWebSocket: /ws\n", {
        status: 200,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket", { status: 426 });
    }

    // A single short-lived lobby/matchmaker DO coordinates queue pairing.
    // Once paired, both clients remain on the same hibernatable DO so battle
    // packets can be relayed with minimal protocol changes to the existing APK.
    const id = env.MATCH_ROOM.idFromName("global-lobby");
    return env.MATCH_ROOM.get(id).fetch(request);
  },
};

export class MatchRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
    this.restoreSessions();
  }

  restoreSessions() {
    this.sessions = new Map();
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment();
      if (attachment) this.sessions.set(ws, attachment);
    }
  }

  async fetch(request) {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    const session = {
      id: crypto.randomUUID(),
      nickname: "Player",
      matchId: null,
      queued: false,
    };

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(session);
    this.sessions.set(server, session);

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    const session = this.session(ws);
    if (!session) return;

    let message;
    try {
      message = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }

    switch (message.type) {
      case "ping":
        send(ws, { type: "pong" });
        return;

      case "queue_join":
        session.nickname = safeNickname(message.nickname);
        session.queued = true;
        ws.serializeAttachment(session);
        this.tryMatch();
        return;

      case "queue_leave":
        session.queued = false;
        ws.serializeAttachment(session);
        return;

      case "select_update":
      case "select_lock": {
        if (!session.matchId) return;
        const hero = safeHero(message.hero);
        if (!hero) return;

        session.hero = hero;
        if (message.type === "select_lock") session.locked = true;
        ws.serializeAttachment(session);

        const peerEntry = [...this.sessions.entries()].find(([peer, peerSession]) =>
          peer !== ws &&
          peerSession?.matchId === session.matchId &&
          peer.readyState === WebSocket.OPEN
        );
        if (!peerEntry) return;

        const [peer, peerSession] = peerEntry;
        send(peer, { type: message.type, hero });

        if (message.type === "select_lock" && session.locked && peerSession.locked &&
            !session.matchStarted && !peerSession.matchStarted) {
          session.matchStarted = true;
          peerSession.matchStarted = true;
          ws.serializeAttachment(session);
          peer.serializeAttachment(peerSession);

          const seed = Math.floor(Math.random() * 2147483646) + 1;
          const base = {
            type: "match_start",
            matchId: session.matchId,
            delayMs: 1500,
            mapId: 1,
            seed,
            opponentIsBot: false,
          };

          send(ws, {
            ...base,
            team: session.forcedTeam ?? 0,
            yourHero: session.hero,
            enemyHero: peerSession.hero,
            yourTeamCsv: session.hero,
            enemyTeamCsv: peerSession.hero,
            yourNickname: session.nickname,
            enemyNickname: peerSession.nickname,
          });
          send(peer, {
            ...base,
            team: peerSession.forcedTeam ?? 1,
            yourHero: peerSession.hero,
            enemyHero: session.hero,
            yourTeamCsv: peerSession.hero,
            enemyTeamCsv: session.hero,
            yourNickname: peerSession.nickname,
            enemyNickname: session.nickname,
          });
        }
        return;
      }

      case "latency_ping":
        send(ws, { type: "latency_pong", seq: message.seq ?? 1 });
        return;

      case "input_event":
      case "hero_snap":
      case "knock_snap":
      case "battle_stat":
      case "flog_wave":
      case "flog_snap":
      case "guardian_spawn":
      case "tower_destroy":
      case "summon_death":
      case "match_end":
      case "match_ui":
        this.relayToMatch(ws, raw);
        return;

      default:
        // Unknown packets are ignored deliberately so future client versions
        // can add message types without breaking older server versions.
        return;
    }
  }

  tryMatch() {
    const queued = [];
    for (const [ws, session] of this.sessions) {
      if (session.queued && !session.matchId && ws.readyState === WebSocket.OPEN) {
        queued.push([ws, session]);
      }
    }

    if (queued.length < 2) {
      for (const [ws] of queued) send(ws, { type: "queue_waiting" });
      return;
    }

    const [[a, sa], [b, sb]] = queued;
    const matchId = crypto.randomUUID();

    // Stable role assignment for the existing client:
    // player A gets the Konoha side, player B gets the opposing side.
    sa.matchId = matchId;
    sa.queued = false;
    sa.forcedTeam = 0;
    sa.hero = null;
    sa.locked = false;
    sa.matchStarted = false;
    sb.matchId = matchId;
    sb.queued = false;
    sb.forcedTeam = 1;
    sb.hero = null;
    sb.locked = false;
    sb.matchStarted = false;
    a.serializeAttachment(sa);
    b.serializeAttachment(sb);

    const base = {
      type: "match_found",
      matchId,
      opponentIsBot: false,
    };

    send(a, {
      ...base,
      forcedTeam: 0,
      enemyHeroName: sb.nickname,
    });

    send(b, {
      ...base,
      forcedTeam: 1,
      enemyHeroName: sa.nickname,
    });
  }

  relayToMatch(sender, raw) {
    const senderSession = this.session(sender);
    if (!senderSession?.matchId) return;

    for (const [ws, session] of this.sessions) {
      if (
        ws !== sender &&
        session?.matchId === senderSession.matchId &&
        ws.readyState === WebSocket.OPEN
      ) {
        send(ws, raw);
      }
    }
  }

  session(ws) {
    let session = this.sessions.get(ws);
    if (session) return session;

    const attachment = ws.deserializeAttachment();
    if (attachment) {
      session = attachment;
      this.sessions.set(ws, session);
    }
    return session;
  }

  async webSocketClose(ws) {
    const session = this.session(ws);

    if (session?.matchId) {
      for (const [peer, peerSession] of this.sessions) {
        if (
          peer !== ws &&
          peerSession?.matchId === session.matchId &&
          peer.readyState === WebSocket.OPEN
        ) {
          send(peer, { type: "opponent_left" });
        }
      }
    }

    this.sessions.delete(ws);
  }

  async webSocketError(ws) {
    this.sessions.delete(ws);
  }
}
