'use strict';
// Light Show: the head unit's diagnostic transport answering APP_REQUEST_TEMPORARILY_NOT_ACCEPTED
// (issue #7, X5 G05). Refused requests never reach the car, so the link retries them with a
// bounded pause instead of failing at once; timers start only once the transport took a request.
const assert = require('assert');
const path = require('path');
const APP = path.join(__dirname, '../apps/light_show');
const Link = require(APP + '/link');
const Scan = require(APP + '/ecu-scan');
const report = require(APP + '/diagnostics');

const log = { info() {}, warn() {} };
const BUSY = { TasuErrorEnum: 'APP_REQUEST_TEMPORARILY_NOT_ACCEPTED' };
const OK = { TasuErrorEnum: 'NO_ERROR' };

function linkWith(refusals, replyFor) {
    const calls = [];
    const signals = {
        call: async (proxy, method, req) => {
            calls.push(req);
            if (calls.length <= refusals) return BUSY;
            const reply = replyFor(req);
            if (reply) setTimeout(() => {
                const header = Array(9).fill(0); header[6] = req.targetAddress;
                link.diag._onResponse({ errorCode: 'NO_ERROR', udsResponse: header.concat(reply) });
            }, 5);
            return OK;
        },
    };
    const link = new Link(signals, log);
    link.diag.p = {}; link.available = true;
    return { link, calls };
}

(async () => {
    {
        const p = Link.busyRetry(true, false, false), r = Link.busyRetry(false, true, false), c = Link.busyRetry(false, false, false);
        assert.ok(p.maxRetries >= 5 && r.maxRetries >= 6, 'identity reads and releases wait for a busy transport');
        const total = (o) => Array.from({ length: o.maxRetries }, (_, i) => o.retryBaseMs * (i + 1)).reduce((a, b) => a + b, 0);
        assert.ok(total(c) <= 700, 'show steps only wait briefly');
        assert.ok(total(r) <= 6000 && total(p) <= 6000, 'every wait is bounded');
        console.log('ok: bounded busy retry profiles');
    }
    {
        // identity read: refused twice, then answered; the hard timeout must not have expired during the retries
        const { link, calls } = linkWith(2, () => [0x62, 0xF1, 0x50, 0x0F, 0x26, 0xC8]);
        const index = await link.readIdentity(0x43);
        assert.strictEqual(index, '0F26C8');
        assert.strictEqual(calls.length, 3);
        const row = link.trace[link.trace.length - 1];
        assert.strictEqual(row.busy, 2);
        assert.ok(!row.error);
        assert.match(report({ state: 'IDLE', note: 'Ready' }, link.trace), /transport busy x2/);
        console.log('ok: busy identity read is retried and reported');
    }
    {
        // release-type request (FLM STOP) refused for ~1.6 s, still goes through: hard timeout 1200 ms counts from acceptance
        const { link, calls } = linkWith(4, (req) => [0x71, 0x02, 0xA5, 0x4B]);
        link.verifiedFlm[0x43] = '0F26C0';
        const u = await link.flmStop('left');
        assert.deepStrictEqual(u.slice(0, 4), [0x71, 0x02, 0xA5, 0x4B]);
        assert.strictEqual(calls.length, 5);
        console.log('ok: STOP survives a busy transport longer than its reply timeout');
    }
    {
        // permanently busy: bounded, clear message, link usable afterwards
        const { link, calls } = linkWith(100, () => null);
        link.verifiedFlm[0x43] = '0F26C0';
        const started = Date.now();
        await assert.rejects(link.flmStart('left', 1), /TEMPORARILY_NOT_ACCEPTED.*stayed busy after 3 retries/);
        assert.strictEqual(calls.length, 4);
        assert.ok(Date.now() - started < 1500);
        assert.strictEqual(link._busy, false, 'link is free again');
        console.log('ok: permanently busy transport fails bounded with a hint');
    }
    {
        // functional scan refused: pause before the individual identity checks
        const slept = [];
        const fake = {
            scan: async () => { throw new Error('transport refused: APP_REQUEST_TEMPORARILY_NOT_ACCEPTED'); },
            readIdentity: async (a) => ({ 0x40: '0F2680', 0x43: '0F26C0', 0x44: '0F26D0' })[a] || (() => { throw new Error('timeout'); })(),
            readVehicleOrder: async () => { throw new Error('none'); },
        };
        const p = await Scan.scan(fake, log, null, { sleep: async (ms) => { slept.push(ms); } });
        assert.deepStrictEqual(slept, [2000]);
        assert.match(p.note, /TEMPORARILY_NOT_ACCEPTED/);
        assert.strictEqual(p.flm.left.support, 'verified');
        console.log('ok: busy functional scan falls back to paced individual checks');
    }
})().catch((e) => { console.error(e); process.exit(1); });
