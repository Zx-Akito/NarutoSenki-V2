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

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function normalizeUsername(value) {
  return String(value ?? "").trim().toLowerCase();
}

function validUsername(username) {
  return /^[a-z0-9_]{3,24}$/.test(username);
}

function validPassword(password) {
  return typeof password === "string" && password.length >= 6 && password.length <= 128;
}

function toBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function hashPassword(password, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: 100000,
      hash: "SHA-256",
    },
    key,
    256,
  );
  return `pbkdf2_sha256$100000${toBase64(salt)}${toBase64(new Uint8Array(bits))}`;
}

async function verifyPassword(password, stored) {
  const value = String(stored);
  let iterations;
  let saltText;
  let hashText;

  const parts = value.split("$");
  if (parts.length === 4 && parts[0] === "pbkdf2_sha256") {
    iterations = Number(parts[1]);
    saltText = parts[2];
    hashText = parts[3];
  } else if (value.startsWith("pbkdf2_sha256$100000") && value.length === 88) {
    // Compatibility with accounts created before the missing separators were fixed.
    iterations = 100000;
    saltText = value.slice(20, 44);
    hashText = value.slice(44);
  } else {
    return false;
  }

  if (!Number.isInteger(iterations) || iterations < 1) return false;

  const salt = fromBase64(saltText);
  const expected = fromBase64(hashText);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    expected.length * 8,
  );
  return constantTimeEqual(new Uint8Array(bits), expected);
}

function authToken(request) {
  const value = request.headers.get("authorization") ?? "";
  return value.startsWith("Bearer ") ? value.slice(7).trim() : "";
}

function publicAccount(row) {
  return { id: row.id, username: row.username, created_at: row.created_at, group_id: row.group_id ?? "0", pwr: row.pwr ?? 0, pts: row.pts ?? 0, coins: row.coins ?? 0 };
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
  const hero = String(value ?? "").replace(/["\u0000-\u001f\u007f]/g, "").trim();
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

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: {
        ...JSON_HEADERS,
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type,authorization",
      }});
    }

    if (url.pathname === "/api/public/stats" && request.method === "GET") {
      const counts = await env.DB.prepare(
        "SELECT COUNT(*) AS registered_players, SUM(CASE WHEN pts > 0 OR pwr > 0 THEN 1 ELSE 0 END) AS ranked_players FROM accounts"
      ).first();
      const onlineResponse = await env.MATCH_ROOM.get(env.MATCH_ROOM.idFromName("global-lobby"))
        .fetch("https://match-room.internal/stats");
      const onlineData = await onlineResponse.json().catch(() => ({ online_now: 0 }));
      return json({
        ok: true,
        registered_players: Number(counts?.registered_players ?? 0),
        ranked_players: Number(counts?.ranked_players ?? 0),
        online_now: Number(onlineData.online_now ?? 0),
      });
    }

    if (url.pathname === "/api/leaderboard" && request.method === "GET") {
      const requestedLimit = Number(url.searchParams.get("limit") ?? 8);
      const limit = Number.isInteger(requestedLimit) ? Math.min(20, Math.max(1, requestedLimit)) : 8;
      const result = await env.DB.prepare(
        "SELECT username, pts, pwr FROM accounts WHERE pts > 0 OR pwr > 0 ORDER BY pts DESC, pwr DESC, username ASC LIMIT ?1"
      ).bind(limit).all();
      return json({
        ok: true,
        players: (result.results ?? []).map((row) => ({
          username: row.username,
          pts: Number(row.pts ?? 0),
          pwr: Number(row.pwr ?? 0),
        })),
      });
    }

    if (url.pathname === "/api/register" && request.method === "POST") {
      const body = await readJson(request);
      const username = normalizeUsername(body?.username);
      const password = body?.password;

      if (!validUsername(username)) {
        return json({ ok: false, error: "Username must be 3-24 characters using letters, numbers, or underscore." }, 400);
      }
      if (!validPassword(password)) {
        return json({ ok: false, error: "Password must be 6-128 characters." }, 400);
      }

      const existing = await env.DB.prepare(
        "SELECT id FROM accounts WHERE username = ?1 LIMIT 1"
      ).bind(username).first();
      if (existing) {
        return json({ ok: false, error: "Username already exists." }, 409);
      }

      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      const passwordHash = await hashPassword(password);

      await env.DB.prepare(
        "INSERT INTO accounts (id, username, password_hash, created_at) VALUES (?1, ?2, ?3, ?4)"
      ).bind(id, username, passwordHash, createdAt).run();

      return json({
        ok: true,
        account: { id, username, created_at: createdAt },
      }, 201);
    }

    if (url.pathname === "/api/login" && request.method === "POST") {
      const body = await readJson(request);
      const username = normalizeUsername(body?.username);
      const password = body?.password;

      if (!validUsername(username) || typeof password !== "string") {
        return json({ ok: false, error: "Invalid username or password." }, 401);
      }

      const account = await env.DB.prepare(
        "SELECT id, username, password_hash, created_at, group_id, pwr, pts, coins FROM accounts WHERE username = ?1 LIMIT 1"
      ).bind(username).first();

      if (!account || !(await verifyPassword(password, account.password_hash))) {
        return json({ ok: false, error: "Invalid username or password." }, 401);
      }

      const token = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

      await env.DB.prepare(
        "INSERT INTO sessions (token, account_id, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)"
      ).bind(token, account.id, createdAt, expiresAt).run();

      return json({
        ok: true,
        token,
        expires_at: expiresAt,
        account: publicAccount(account),
      });
    }

    if (url.pathname === "/api/me" && request.method === "GET") {
      const token = authToken(request);
      if (!token) return json({ ok: false, error: "Not authenticated." }, 401);

      const row = await env.DB.prepare(
        "SELECT a.id, a.username, a.created_at, a.group_id, a.pwr, a.pts, a.coins, s.expires_at FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token = ?1 LIMIT 1"
      ).bind(token).first();

      if (!row || new Date(row.expires_at).getTime() <= Date.now()) {
        if (row) {
          await env.DB.prepare("DELETE FROM sessions WHERE token = ?1").bind(token).run();
        }
        return json({ ok: false, error: "Session expired." }, 401);
      }

      return json({
        ok: true,
        account: publicAccount(row),
        expires_at: row.expires_at,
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
    const url = new URL(request.url);
    if (url.pathname === "/stats" && request.method === "GET") {
      const onlineNow = [...this.sessions.entries()].filter(([ws]) => ws.readyState === WebSocket.OPEN).length;
      return json({ ok: true, online_now: onlineNow });
    }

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
