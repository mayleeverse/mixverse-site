// A small MQTT 3.1.1 client over WebSockets, for WORLD's lobby and rooms on free public brokers. Only what the game
// needs: QoS 0 publish / subscribe, retained messages (the lobby list) and a last will (the broker clears a room's
// lobby entry by itself if the host's game closes without saying goodbye). No outside libraries.

const enc = new TextEncoder(), dec = new TextDecoder();
const str = (s) => { const b = enc.encode(s); const o = new Uint8Array(2 + b.length); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; };
const bin = (b) => { const o = new Uint8Array(2 + b.length); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; };
function packet(type, flags, ...parts) {
  const body = concat(parts); let n = body.length; const len = [];
  do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; len.push(d); } while (n > 0);
  return concat([Uint8Array.of((type << 4) | flags, ...len), body]);
}
function concat(parts) { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; }
const asBytes = (x) => x instanceof Uint8Array ? x : typeof x === 'string' ? enc.encode(x) : new Uint8Array(x || 0);

// connect: resolves with the client once the broker has accepted us, rejects on refusal / timeout / a dead socket
export function mqttConnect(url, { clientId, keepalive = 30, will = null, onMessage = () => {}, onClose = () => {}, timeout = 8000 } = {}) {
  return new Promise((resolve, reject) => {
    let ws; try { ws = new WebSocket(url, ['mqtt']); } catch (e) { reject(e); return; }
    ws.binaryType = 'arraybuffer';
    let buf = new Uint8Array(0), open = false, done = false, pid = 1, ping = null, lastIn = performance.now();
    const subs = new Set();
    const send = (p) => { if (ws.readyState === 1) ws.send(p); };
    const fail = (e) => { if (done) return; done = true; clearTimeout(to); try { ws.close(); } catch (er) {} reject(e); };
    const to = setTimeout(() => fail(new Error('timeout')), timeout);
    const client = {
      url, get open() { return open; },
      publish(topic, payload, { retain = false } = {}) { if (open) send(packet(3, retain ? 1 : 0, str(topic), asBytes(payload))); },
      subscribe(topic) { subs.add(topic); if (open) { const id = pid++ & 0xffff || 1; send(packet(8, 2, Uint8Array.of(id >> 8, id & 255), str(topic), Uint8Array.of(0))); } },
      unsubscribe(topic) { subs.delete(topic); if (open) { const id = pid++ & 0xffff || 1; send(packet(10, 2, Uint8Array.of(id >> 8, id & 255), str(topic))); } },
      close() { if (!open) { try { ws.close(); } catch (e) {} return; } try { send(Uint8Array.of(0xe0, 0)); } catch (e) {} open = false; clearInterval(ping); setTimeout(() => { try { ws.close(); } catch (e) {} }, 60); },
    };
    ws.onopen = () => {
      // CONNECT: protocol MQTT level 4, clean session, the will if any (QoS 0, retained), keep-alive
      const flags = 0x02 | (will ? 0x04 | (will.retain ? 0x20 : 0) : 0);
      const parts = [str('MQTT'), Uint8Array.of(4, flags, keepalive >> 8, keepalive & 255), str(clientId)];
      if (will) parts.push(str(will.topic), bin(asBytes(will.payload)));
      send(packet(1, 0, ...parts));
    };
    ws.onmessage = (ev) => {
      lastIn = performance.now();
      const a = new Uint8Array(ev.data); const nb = new Uint8Array(buf.length + a.length); nb.set(buf); nb.set(a, buf.length); buf = nb;
      for (;;) {   // (a frame can hold several packets, or part of one)
        if (buf.length < 2) break;
        let mul = 1, len = 0, i = 1, b;
        do { if (i >= buf.length) return; b = buf[i++]; len += (b & 127) * mul; mul *= 128; } while (b & 128);
        if (buf.length < i + len) break;
        const type = buf[0] >> 4, flags = buf[0] & 15, body = buf.subarray(i, i + len);
        buf = buf.slice(i + len);
        if (type === 2) {   // CONNACK
          if (body[1] !== 0) { fail(new Error('refused ' + body[1])); return; }
          open = true; done = true; clearTimeout(to);
          // (keep-alive: a ping now and then; the line counts as dead only when nothing has come in for a while that the
          // page was actually running. After the page itself stalled (a long load, a slow laptop catching up) the replies
          // that came in meanwhile are still waiting their turn: the clock restarts instead of dropping a working line)
          let tick = performance.now();
          ping = setInterval(() => {
            const now = performance.now(); if (now - tick > keepalive * 1000) lastIn = now; tick = now;
            send(Uint8Array.of(0xc0, 0)); if (now - lastIn > keepalive * 1500 + 4000) { try { ws.close(); } catch (e) {} }
          }, keepalive * 1000 * 0.6);
          for (const t of subs) client.subscribe(t);
          resolve(client);
        } else if (type === 3) {   // PUBLISH (QoS 0 here; a packet id is skipped if a broker sends QoS 1+)
          const tl = (body[0] << 8) | body[1], topic = dec.decode(body.subarray(2, 2 + tl));
          let p = 2 + tl; if ((flags >> 1) & 3) p += 2;
          try { onMessage(topic, body.slice(p), !!(flags & 1)); } catch (e) { console.error(e); }
        }
      }
    };
    ws.onerror = () => fail(new Error('socket'));
    ws.onclose = () => { const was = open; open = false; clearInterval(ping); if (!done) fail(new Error('closed')); else if (was) onClose(); };
  });
}
export const textOf = (b) => dec.decode(b);
