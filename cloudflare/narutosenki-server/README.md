# NarutoSenki Cloudflare Server

Free-first multiplayer backend for NarutoSenki using Cloudflare Workers + a Durable Object.

## Endpoints

- HTTP health check: /health
- WebSocket: /ws

The current APK protocol expects:

- queue_join
- queue_waiting
- match_found
- ping / pong
- latency_ping / latency_pong
- input_event
- hero_snap
- knock_snap
- battle_stat
- flog_wave
- flog_snap
- guardian_spawn
- tower_destroy
- summon_death
- match_end
- match_ui
- opponent_left

The Durable Object currently keeps matchmaking and paired battle relay on one hibernatable object so it works with the existing client without requiring a second WebSocket reconnect.

## Deploy

Install Wrangler and authenticate with a Cloudflare account:

    npm install
    npx wrangler login
    npx wrangler deploy

After deployment Wrangler prints a workers.dev URL. The game WebSocket endpoint is:

    wss://<your-worker>.workers.dev/ws

The Android client must use that URL instead of ws://127.0.0.1:3003.

## Health test

Open:

    https://<your-worker>.workers.dev/health

It should return JSON containing "ok": true.

## Scaling note

This first implementation deliberately keeps the existing client's single WebSocket connection. The global lobby Durable Object is therefore a coordination point. It is suitable for the initial free deployment/test.

For very large concurrency, the next version should use a short matchmaking DO followed by per-match Durable Objects, with the client reconnecting to a match-specific WebSocket. Cloudflare's WebSocket Hibernation API is designed for long-lived connections and Durable Objects can coordinate thousands of clients per instance.
