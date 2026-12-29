// 서버를 실제로 띄워 놓고 HTTP와 소켓으로 확인하는 통합 테스트.
// DB_* 환경변수로 "비어 있는 테스트용 DB"를 지정해야 한다. (운영 DB 금지)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const mysql = require('mysql2/promise');
const { io } = require('socket.io-client');

const PORT = Number(process.env.TEST_PORT || 3100);
const BASE = `http://127.0.0.1:${PORT}`;
const SECRET = 'integration-test-secret-key';
const run = Date.now().toString(36);

let server;
let output = '';
let db;
const sockets = [];

const startServer = () => new Promise((resolve, reject) => {
    server = spawn(process.execPath, ['server.js'], {
        cwd: path.join(__dirname, '..'),
        env: { ...process.env, PORT: String(PORT), JWT_SECRET_KEY: SECRET, DB_ALLOW_PUBLIC_KEY: 'true' },
    });
    const timer = setTimeout(() => reject(new Error(`서버가 켜지지 않음\n${output}`)), 30000);
    const onData = (chunk) => {
        output += chunk;
        if (output.includes('Server running')) { clearTimeout(timer); resolve(); }
    };
    server.stdout.on('data', onData);
    server.stderr.on('data', onData);
    server.on('exit', (code) => reject(new Error(`서버 종료(${code})\n${output}`)));
});

const api = async (method, url, { token, body } = {}) => {
    const isForm = body instanceof FormData;
    const res = await fetch(BASE + url, {
        method,
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body && !isForm ? JSON.stringify(body) : body,
    });
    return { status: res.status, json: await res.json().catch(() => null) };
};

const makeUser = async (name) => {
    const id = `${name}_${run}`;
    const email = `${id}@example.com`;
    const created = await api('POST', '/api/auth/register', {
        body: { username: id, nickname: id, email, password: 'test-password' },
    });
    assert.equal(created.status, 201);
    const login = await api('POST', '/api/auth/login', { body: { email, password: 'test-password' } });
    assert.equal(login.status, 200);
    return { id: created.json.userId, nickname: id, email, token: login.json.token };
};

const connect = (token) => new Promise((resolve, reject) => {
    const socket = io(BASE, { query: { token }, transports: ['websocket'], reconnection: false });
    sockets.push(socket);
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
});

const once = (socket, event) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${event} 이벤트가 오지 않음`)), 3000);
    socket.once(event, (data) => { clearTimeout(timer); resolve(data); });
});

const makeRoom = async (owner) => {
    const res = await api('POST', '/api/chatrooms', { token: owner.token, body: { room_name: `room_${run}` } });
    assert.equal(res.status, 201);
    return res.json.data.room_id;
};

let alice;
let bob;

before(async () => {
    await startServer();
    db = await mysql.createConnection({
        host: process.env.DB_HOST, port: process.env.DB_PORT || 3306,
        user: process.env.DB_USERNAME, password: process.env.DB_PASSWORD, database: process.env.DB_DATABASE,
        allowPublicKeyRetrieval: true,
    });
    alice = await makeUser('alice');
    bob = await makeUser('bob');
});

after(async () => {
    sockets.forEach((s) => s.disconnect());
    if (db) await db.end();
    if (server) { server.removeAllListeners('exit'); server.kill(); }
});

test('서버 로그에 JWT 비밀키가 찍히지 않는다', () => {
    assert.ok(!output.includes(SECRET));
});

test('토큰이 없으면 401, 비밀번호가 틀려도 401', async () => {
    assert.equal((await api('GET', '/api/auth/profile')).status, 401);
    const res = await api('POST', '/api/auth/login', { body: { email: alice.email, password: 'wrong' } });
    assert.equal(res.status, 401);
});

test('가입 전에 이메일, 아이디, 닉네임이 겹치는지 확인한다', async () => {
    for (const [field, used] of [['email', alice.email], ['username', alice.nickname], ['nickname', alice.nickname]]) {
        assert.equal((await api('GET', `/api/auth/check/${field}?${field}=${used}`)).status, 409);
        assert.equal((await api('GET', `/api/auth/check/${field}?${field}=new_${run}`)).status, 200);
    }
    assert.equal((await api('GET', '/api/auth/check/password?password=x')).status, 400);
});

test('일반 사용자는 관리자 API를 쓸 수 없다', async () => {
    assert.equal((await api('GET', '/api/admin/users/all', { token: alice.token })).status, 403);
});

test('닉네임으로 검색되고, 남의 이메일은 가려서 보여 준다', async () => {
    const res = await api('GET', `/api/auth/search?nickname=${bob.nickname}`, { token: alice.token });
    assert.equal(res.status, 200);
    assert.equal(res.json.data.length, 1);
    assert.equal(res.json.data[0].email, 'bo***@example.com');
});

test('참여하지 않은 채팅방의 메시지는 읽을 수 없다', async () => {
    const roomId = await makeRoom(alice);
    await api('POST', `/api/chatrooms/${roomId}/messages`, { token: alice.token, body: { content: 'secret' } });
    assert.equal((await api('GET', `/api/chatrooms/${roomId}/messages`, { token: bob.token })).status, 403);
    assert.equal((await api('GET', `/api/chatrooms/${roomId}/messages`, { token: alice.token })).json.data.length, 1);
});

test('메시지가 50개를 넘으면 가장 최근 50개를 시간순으로 준다', async () => {
    const roomId = await makeRoom(alice);
    for (let i = 1; i <= 55; i += 1) {
        await api('POST', `/api/chatrooms/${roomId}/messages`, { token: alice.token, body: { content: `m${i}` } });
    }
    const { json } = await api('GET', `/api/chatrooms/${roomId}/messages`, { token: alice.token });
    assert.equal(json.data.length, 50);
    assert.equal(json.data[0].content, 'm6');
    assert.equal(json.data[49].content, 'm55');
});

test('두 사용자가 소켓으로 실시간 대화를 주고받는다', async () => {
    const roomId = await makeRoom(alice);
    const a = await connect(alice.token);
    const b = await connect(bob.token);
    for (const s of [a, b]) {
        const joined = once(s, 'roomJoined');
        s.emit('joinRoom', roomId);
        await joined;
    }
    const received = once(b, 'newMessage');
    a.emit('sendMessage', { roomId, content: '안녕하세요' });
    const msg = await received;
    assert.equal(msg.content, '안녕하세요');
    assert.equal(msg.sender.nickname, alice.nickname);
});

test('다른 방으로 옮기면 이전 방의 메시지는 오지 않는다', async () => {
    const room1 = await makeRoom(alice);
    const room2 = await makeRoom(alice);
    const a = await connect(alice.token);
    const b = await connect(bob.token);
    const join = async (s, roomId) => { const p = once(s, 'roomJoined'); s.emit('joinRoom', roomId); await p; };
    await join(b, room1);
    await join(b, room2);
    await join(a, room1);
    const seen = [];
    b.on('newMessage', (m) => seen.push(m.content));
    const echoed = once(a, 'newMessage');
    a.emit('sendMessage', { roomId: room1, content: '1번 방 이야기' });
    await echoed;
    await new Promise((r) => { setTimeout(r, 300); });
    assert.deepEqual(seen, []);
});

test('DB까지 정상이면 /health 가 200을 준다', async () => {
    assert.equal((await api('GET', '/health')).status, 200);
});

test('잘못된 토큰으로는 소켓에 연결할 수 없다', async () => {
    await assert.rejects(connect('invalid-token'));
});

test('소켓에 빈 데이터를 보내도 서버가 죽지 않는다', async () => {
    const s = await connect(alice.token);
    s.emit('sendMessage');
    s.emit('joinRoom', 'abc');
    await new Promise((r) => { setTimeout(r, 500); });
    assert.equal((await fetch(BASE)).status, 200);
});

test('여행 코스의 일차별 날짜가 저장된다', async () => {
    const res = await api('POST', '/api/trips', {
        token: alice.token,
        body: {
            title: '교토', startDate: '2026-01-30', endDate: '2026-02-01',
            stops: [
                { day: 1, order: 1, name: 'A', lat: 35.0, lng: 135.7 },
                { day: 3, order: 1, name: 'B', lat: 35.1, lng: 135.8 },
            ],
        },
    });
    assert.equal(res.status, 201);
    const { json } = await api('GET', `/api/trips/${res.json.data.trip_id}`);
    assert.deepEqual(json.data.Days.map((d) => d.trip_date), ['2026-01-30', '2026-02-01']);
});

test('여행 저장이 중간에 실패하면 아무것도 남지 않는다', async () => {
    const title = `rollback_${run}`;
    const res = await api('POST', '/api/trips', {
        token: alice.token,
        body: {
            title, startDate: '2026-01-30', endDate: '2026-01-31',
            stops: [{ day: 1, order: 1, name: 'A', lat: 35.0, lng: 135.7 }, { day: 1, order: 2, name: 'B', lat: 999, lng: 1 }],
        },
    });
    assert.ok(res.status >= 400);
    const [rows] = await db.query('SELECT COUNT(*) AS n FROM trips WHERE title = ?', [title]);
    assert.equal(rows[0].n, 0);
});

test('다른 사람의 여행과 글은 지울 수 없다', async () => {
    const trip = await api('POST', '/api/trips', {
        token: alice.token,
        body: { title: 't', startDate: '2026-01-01', endDate: '2026-01-01', stops: [{ day: 1, order: 1, name: 'A', lat: 1, lng: 1 }] },
    });
    assert.equal((await api('DELETE', `/api/trips/${trip.json.data.trip_id}`, { token: bob.token })).status, 403);
    const post = await api('POST', '/api/posts', { token: alice.token, body: { title: 't', content: 'c', board_id: 1 } });
    assert.equal((await api('DELETE', `/api/posts/${post.json.postId}`, { token: bob.token })).status, 403);
});

test('이미지인 척하는 HTML 파일은 올릴 수 없다', async () => {
    const form = new FormData();
    form.append('title', 't'); form.append('content', 'c'); form.append('board_id', '1');
    form.append('image', new Blob(['<script>1</script>'], { type: 'image/png' }), 'x.html');
    assert.equal((await api('POST', '/api/posts', { token: alice.token, body: form })).status, 400);
});

test('PNG 이미지는 올라가고 다시 열린다', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    const form = new FormData();
    form.append('title', 't'); form.append('content', 'c'); form.append('board_id', '1');
    form.append('image', new Blob([png], { type: 'image/png' }), '사진.png');
    const res = await api('POST', '/api/posts', { token: alice.token, body: form });
    assert.equal(res.status, 201);
    const img = await fetch(`${BASE}/uploads/${encodeURIComponent(res.json.image_url)}`);
    assert.equal(img.status, 200);
    assert.equal(img.headers.get('content-type'), 'image/png');
});
