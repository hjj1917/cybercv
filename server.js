require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'cybercv-secret-2024';
const USERS_FILE = path.join(__dirname, 'users.json');

// Middleware
app.use(cors());
app.use(express.json());
app.use(cookieParser());
app.use(express.static('public'));

// ==================== Auth ====================
function authMiddleware(req, res, next) {
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ error: '未登录' });
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch {
        return res.status(401).json({ error: 'Token 无效或已过期' });
    }
}

// ==================== User Data ====================
function readUsers() {
    if (!fs.existsSync(USERS_FILE)) return { users: [] };
    return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
}

function saveUsers(data) {
    fs.writeFileSync(USERS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// ==================== AI Providers ====================
const PROVIDERS = {
    baidu: {
        name: '百度文心一言',
        getAccessToken: async () => {
            const r = await fetch(`https://aip.baidubce.com/oauth/2.0/token?grant_type=client_credentials&client_id=${process.env.BAIDU_API_KEY}&client_secret=${process.env.BAIDU_SECRET_KEY}`, { method: 'POST' });
            const d = await r.json(); return d.access_token;
        },
        call: async (token, prompt) => {
            const r = await fetch(`https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/chat/completions_pro?access_token=${token}`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: [{ role: 'user', content: prompt }] })
            });
            const d = await r.json(); if (d.error_code) throw new Error(d.error_msg); return d.result;
        },
        callWithHistory: async (token, messages) => {
            const r = await fetch(`https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/chat/completions_pro?access_token=${token}`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages })
            });
            const d = await r.json(); if (d.error_code) throw new Error(d.error_msg); return d.result;
        }
    },
    openai: {
        name: 'OpenAI GPT',
        call: async (prompt) => {
            const r = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.OPENAI_API_KEY}` },
                body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-3.5-turbo', messages: [{ role: 'user', content: prompt }], temperature: 0.7 })
            });
            const d = await r.json(); if (d.error) throw new Error(d.error.message); return d.choices[0].message.content;
        },
        callWithHistory: async (messages) => {
            const r = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.OPENAI_API_KEY}` },
                body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-3.5-turbo', messages, temperature: 0.7 })
            });
            const d = await r.json(); if (d.error) throw new Error(d.error.message); return d.choices[0].message.content;
        }
    },
    anthropic: {
        name: 'Anthropic Claude',
        call: async (prompt) => {
            const r = await fetch('https://api.anthropic.com/v1/messages', {
                method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
                body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-3-haiku-20240307', max_tokens: 2048, messages: [{ role: 'user', content: prompt }] })
            });
            const d = await r.json(); if (d.error) throw new Error(d.error.message); return d.content[0].text;
        },
        callWithHistory: async (messages) => {
            const r = await fetch('https://api.anthropic.com/v1/messages', {
                method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
                body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-3-haiku-20240307', max_tokens: 2048, messages })
            });
            const d = await r.json(); if (d.error) throw new Error(d.error.message); return d.content[0].text;
        }
    },
    google: {
        name: 'Google Gemini',
        call: async (prompt) => {
            const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GOOGLE_MODEL || 'gemini-pro'}:generateContent?key=${process.env.GOOGLE_API_KEY}`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.7, maxOutputTokens: 2048 } })
            });
            const d = await r.json(); if (d.error) throw new Error(d.error.message); return d.candidates[0].content.parts[0].text;
        },
        callWithHistory: async (messages) => {
            const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GOOGLE_MODEL || 'gemini-pro'}:generateContent?key=${process.env.GOOGLE_API_KEY}`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contents: messages, generationConfig: { temperature: 0.7, maxOutputTokens: 2048 } })
            });
            const d = await r.json(); if (d.error) throw new Error(d.error.message); return d.candidates[0].content.parts[0].text;
        }
    },
    longcat: {
        name: 'LongCat',
        call: async (prompt) => {
            const r = await fetch(`https://api.longcat.chat/openai/v1/chat/completions`, {
                method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.LONGCAT_API_KEY}` },
                body: JSON.stringify({ model: 'LongCat-2.0-Preview', messages: [{ role: 'user', content: prompt }], temperature: 0.7 })
            });
            const d = await r.json(); if (d.error) throw new Error(d.error.message || 'LongCat API 错误'); return d.choices[0].message.content;
        },
        callWithHistory: async (messages) => {
            const r = await fetch(`https://api.longcat.chat/openai/v1/chat/completions`, {
                method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.LONGCAT_API_KEY}` },
                body: JSON.stringify({ model: 'LongCat-2.0-Preview', messages, temperature: 0.7 })
            });
            const d = await r.json(); if (d.error) throw new Error(d.error.message || 'LongCat API 错误'); return d.choices[0].message.content;
        }
    },
    stepfun: {
        name: '阶跃星辰 StepFun',
        call: async (prompt) => {
            const r = await fetch(`https://api.stepfun.com/v1/chat/completions`, {
                method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.STEPFUN_API_KEY}` },
                body: JSON.stringify({ model: process.env.STEPFUN_MODEL || 'step-1-8k', messages: [{ role: 'user', content: prompt }], temperature: 0.7 })
            });
            const d = await r.json(); if (d.error) throw new Error(d.error.message || 'StepFun API 错误'); return d.choices[0].message.content;
        },
        callWithHistory: async (messages) => {
            const r = await fetch(`https://api.stepfun.com/v1/chat/completions`, {
                method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.STEPFUN_API_KEY}` },
                body: JSON.stringify({ model: process.env.STEPFUN_MODEL || 'step-1-8k', messages, temperature: 0.7 })
            });
            const d = await r.json(); if (d.error) throw new Error(d.error.message || 'StepFun API 错误'); return d.choices[0].message.content;
        }
    }
};

function getAvailableProviders() {
    const available = {};
    if (process.env.STEPFUN_API_KEY) available.stepfun = PROVIDERS.stepfun.name;
    if (process.env.LONGCAT_API_KEY) available.longcat = PROVIDERS.longcat.name;
    if (process.env.BAIDU_API_KEY && process.env.BAIDU_SECRET_KEY) available.baidu = PROVIDERS.baidu.name;
    if (process.env.OPENAI_API_KEY) available.openai = PROVIDERS.openai.name;
    if (process.env.ANTHROPIC_API_KEY) available.anthropic = PROVIDERS.anthropic.name;
    if (process.env.GOOGLE_API_KEY) available.google = PROVIDERS.google.name;
    return available;
}

async function callProvider(providerName, messages) {
    const provider = PROVIDERS[providerName];
    if (!provider) throw new Error(`不支持的 AI 提供商: ${providerName}`);
    if (providerName === 'baidu') {
        const token = await provider.getAccessToken();
        return await provider.callWithHistory(token, messages);
    }
    return await provider.callWithHistory(messages);
}

// ==================== AI Optimization ====================
const OPTIMIZE_PROMPT = `请优化以下简历内容，使其更专业、更有吸引力。保持原有信息真实性，优化语言表达，突出重点。按 JSON 格式返回（纯JSON，不要代码块标记），包含 name, title, phone, email, bio, skills, projects 字段。
简历内容：
姓名: {name}
职位: {title}
电话: {phone}
邮箱: {email}
简介: {bio}
技能: {skills}
经历: {projects}`;

function buildPrompt(data) {
    return OPTIMIZE_PROMPT.replace(/\{(\w+)\}/g, (_, k) => data[k] || '');
}

// ==================== Routes ====================

// 提供商列表
app.get('/api/providers', (req, res) => {
    res.json({ providers: getAvailableProviders() });
});

// AI 优化（单次）
app.post('/api', async (req, res) => {
    try {
        const { name, title, phone, email, bio, skills, projects, provider } = req.body;
        const selected = provider || Object.keys(getAvailableProviders())[0];
        const available = getAvailableProviders();
        if (!available[selected]) return res.status(400).json({ error: `未配置 ${provider}`, available });

        const result = await PROVIDERS[selected].call(buildPrompt({ name, title, phone, email, bio, skills, projects }));
        let cleaned = result.replace(/```json\n?/gi, '').replace(/```\n?/gi, '').trim();
        let parsed;
        try { parsed = JSON.parse(cleaned); } catch { parsed = { raw: cleaned }; }
        res.json({ result: parsed, provider: selected, providerName: PROVIDERS[selected].name });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ==================== Chat / Analyze ====================
const CHAT_HISTORY = new Map();

function getHistory(userId) { return CHAT_HISTORY.get(userId) || []; }

app.post('/api/chat/analyze', async (req, res) => {
    try {
        const userId = req.body.userId || 'anonymous';
        const { name, title, bio, skills, projects } = req.body;
        const available = getAvailableProviders();
        const provider = Object.keys(available)[0];
        if (!provider) return res.status(400).json({ error: '未配置任何 AI 提供商' });

        const systemMsg = `你是 CyberCV 资深简历顾问。请对以下简历做全面分析，返回中文 JSON 格式（不要代码块标记）：
{
  "score": 72,
  "summary": "一句话总评",
  "strengths": ["优点1", "优点2"],
  "weaknesses": ["不足1", "不足2"],
  "suggestions": ["建议1", "建议2"],
  "examples": {"技能描述优化示例": "优化前后对比"}
}`;

        const messages = [
            { role: 'system', content: systemMsg },
            { role: 'user', content: `姓名: ${name}\n职位: ${title}\n简介: ${bio}\n技能: ${skills}\n项目: ${projects}` }
        ];

        const result = await callProvider(provider, messages);
        let cleaned = result.replace(/```json\n?/gi, '').replace(/```\n?/gi, '').trim();
        let parsed; try { parsed = JSON.parse(cleaned); } catch { parsed = { raw: cleaned }; }

        CHAT_HISTORY.set(userId, [systemMsg, ...messages.slice(1), { role: 'assistant', content: result }]);
        res.json({ result: parsed, provider: PROVIDERS[provider].name });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/chat/message', async (req, res) => {
    try {
        const userId = req.body.userId || 'anonymous';
        const { message } = req.body;
        const available = getAvailableProviders();
        const provider = Object.keys(available)[0];
        if (!provider) return res.status(400).json({ error: '未配置 AI 提供商' });

        const history = getHistory(userId);
        history.push({ role: 'user', content: message });
        const result = await callProvider(provider, history);
        history.push({ role: 'assistant', content: result });
        CHAT_HISTORY.set(userId, history);
        res.json({ reply: result });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ==================== Guide (Conversational Resume Builder) ====================
// ==================== AI Resume Extraction ====================
const EXTRACT_PROMPT = `你是一个简历信息提取助手。从以下简历文本中提取结构化信息，返回纯JSON（不要代码块标记）：
{
  "name": "姓名",
  "title": "职位",
  "phone": "电话",
  "email": "邮箱",
  "bio": "个人简介（保留原文，概括性描述）",
  "skills": "技能列表，用逗号分隔",
  "projects": "项目经历（每行一个项目，保留关键信息）",
  "education": "教育背景"
}
如果某个字段找不到，留空字符串。尽量保留原文内容，不要编造。`;

app.post('/api/extract-resume', async (req, res) => {
    try {
        const { text, provider } = req.body;
        if (!text || !text.trim()) return res.status(400).json({ error: '请提供简历文本' });
        
        const available = getAvailableProviders();
        const selected = provider || Object.keys(available)[0];
        if (!available[selected]) return res.status(400).json({ error: '未配置 AI 引擎，请先配置 API 密钥' });

        const prompt = EXTRACT_PROMPT + '\n\n简历内容：\n' + text.slice(0, 8000); // limit to 8k chars
        
        const result = await PROVIDERS[selected].call(prompt);
        let cleaned = result.replace(/```json\n?/gi, '').replace(/```\n?/gi, '').trim();
        let parsed;
        try { parsed = JSON.parse(cleaned); } catch { parsed = { raw: cleaned }; }
        res.json({ result: parsed, provider: selected });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ==================== Guide Routes ====================

const GUIDE_PROMPTS = [
    { field: 'name', question: '你好！我是你的 AI 简历助手。首先，你叫什么名字？' },
    { field: 'title', question: '很高兴认识你！你目前的职位或专业方向是什么？（例如：前端工程师 / 计算机科学本科生）' },
    { field: 'phone', question: '方便留下联系电话吗？' },
    { field: 'email', question: '你的邮箱地址是？' },
    { field: 'bio', question: '简单介绍一下你自己吧——教育背景、兴趣方向、职业目标都可以。' },
    { field: 'skills', question: '你掌握哪些技能？用逗号分隔即可。（例如：Python, JavaScript, React）' },
    { field: 'projects', question: '有什么项目经历或实习经验？简单描述即可。' },
    { field: 'education', question: '你的教育背景？（例如：浙江大学 · 计算机科学 · 本科 · 2019-2023）' }
];

const GUIDE_SESSIONS = new Map();

app.post('/api/guide/start', (req, res) => {
    const sessionId = crypto.randomUUID();
    GUIDE_SESSIONS.set(sessionId, { step: 0, data: {} });
    res.json({ sessionId, question: GUIDE_PROMPTS[0].question, step: 0, total: GUIDE_PROMPTS.length });
});

app.post('/api/guide/step', (req, res) => {
    const { sessionId, answer } = req.body;
    const session = GUIDE_SESSIONS.get(sessionId);
    if (!session) return res.status(404).json({ error: '会话不存在，请重新开始' });

    const current = GUIDE_PROMPTS[session.step];
    session.data[current.field] = answer;

    session.step++;
    if (session.step >= GUIDE_PROMPTS.length) {
        const result = session.data;
        GUIDE_SESSIONS.delete(sessionId);
        res.json({ done: true, data: result });
    } else {
        res.json({ done: false, question: GUIDE_PROMPTS[session.step].question, step: session.step, total: GUIDE_PROMPTS.length });
    }
});

// ==================== Auth Routes ====================

app.post('/api/auth/register', (req, res) => {
    const { username, email, password } = req.body;
    if (!username || !email || !password) return res.status(400).json({ error: '请填写所有字段' });
    if (password.length < 6) return res.status(400).json({ error: '密码至少6位' });

    const data = readUsers();
    if (data.users.find(u => u.email === email)) return res.status(409).json({ error: '该邮箱已被注册' });

    const user = {
        id: crypto.randomUUID(),
        username,
        email,
        password: crypto.createHash('sha256').update(password + JWT_SECRET).digest('hex'),
        createdAt: new Date().toISOString(),
        resumeData: {},
        slug: null,
        siteHtml: null,
        theme: 'cyber'
    };
    data.users.push(user);
    saveUsers(data);

    const token = jwt.sign({ id: user.id, email: user.email, name: user.username }, JWT_SECRET, { expiresIn: '7d' });
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.json({ success: true, user: { id: user.id, email: user.email, name: user.username } });
});

app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: '请填写邮箱和密码' });

    const data = readUsers();
    const user = data.users.find(u => u.email === email);
    if (!user) return res.status(401).json({ error: '用户不存在' });

    const hash = crypto.createHash('sha256').update(password + JWT_SECRET).digest('hex');
    if (user.password !== hash) return res.status(401).json({ error: '密码错误' });

    const token = jwt.sign({ id: user.id, email: user.email, name: user.username }, JWT_SECRET, { expiresIn: '7d' });
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.json({ success: true, user: { id: user.id, email: user.email, name: user.username } });
});

app.post('/api/auth/logout', (req, res) => {
    res.clearCookie('token');
    res.json({ success: true });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
    res.json({ user: req.user });
});

app.post('/api/auth/save-data', authMiddleware, (req, res) => {
    const userId = req.user.id;
    const data = readUsers();
    const idx = data.users.findIndex(u => u.id === userId);
    if (idx === -1) return res.status(404).json({ error: '用户不存在' });
    data.users[idx].resumeData = req.body;
    saveUsers(data);
    res.json({ success: true, message: '简历数据已保存' });
});

app.get('/api/auth/load-data', authMiddleware, (req, res) => {
    const userId = req.user.id;
    const data = readUsers();
    const user = data.users.find(u => u.id === userId);
    res.json({ success: true, data: user?.resumeData || null });
});

app.get('/api/auth/check', (req, res) => {
    const token = req.cookies.token;
    if (!token) return res.json({ loggedIn: false });
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        res.json({ loggedIn: true, user: decoded });
    } catch {
        res.json({ loggedIn: false });
    }
});

// ==================== Public Site System (NEW) ====================

app.post('/api/profile/slug', authMiddleware, (req, res) => {
    const userId = req.user.id;
    const { slug } = req.body;
    if (!slug || !/^[a-zA-Z0-9_\-]+$/.test(slug)) {
        return res.status(400).json({ error: '链接名只支持字母、数字、横线和下划线' });
    }
    const data = readUsers();
    const idx = data.users.findIndex(u => u.id === userId);
    if (idx === -1) return res.status(404).json({ error: '用户不存在' });
    if (data.users.find(u => u.slug === slug && u.id !== userId)) {
        return res.status(409).json({ error: '该链接已被占用，换一个试试' });
    }
    if (data.users[idx].slug) {
        return res.status(400).json({ error: '你已经设置了公开链接' });
    }
    data.users[idx].slug = slug;
    saveUsers(data);
    res.json({ success: true, slug, url: `https://cybercv.app/u/${slug}` });
});

app.get('/api/profile/site-info', authMiddleware, (req, res) => {
    const userId = req.user.id;
    const data = readUsers();
    const user = data.users.find(u => u.id === userId);
    res.json({
        slug: user?.slug || null,
        hasSite: !!user?.siteHtml,
        theme: user?.theme || 'cyber',
        url: user?.slug ? `https://cybercv.app/u/${user.slug}` : null
    });
});

app.post('/api/profile/save-site', authMiddleware, (req, res) => {
    const userId = req.user.id;
    const { siteHtml, theme } = req.body;
    const data = readUsers();
    const idx = data.users.findIndex(u => u.id === userId);
    if (idx === -1) return res.status(404).json({ error: '用户不存在' });
    data.users[idx].siteHtml = siteHtml;
    if (theme) data.users[idx].theme = theme;
    saveUsers(data);
    const slug = data.users[idx].slug;
    res.json({
        success: true,
        url: slug ? `https://cybercv.app/u/${slug}` : null,
        message: slug ? '站点已发布！' : '站点已保存，请先设置公开链接'
    });
});

app.get('/api/profile/load-site', authMiddleware, (req, res) => {
    const userId = req.user.id;
    const data = readUsers();
    const user = data.users.find(u => u.id === userId);
    res.json({ siteHtml: user?.siteHtml || null, theme: user?.theme || 'cyber' });
});

app.get('/api/u/:slug', (req, res) => {
    const { slug } = req.params;
    const data = readUsers();
    const user = data.users.find(u => u.slug === slug);
    if (!user) return res.status(404).json({ error: '找不到该用户的作品集' });
    res.json({
        name: user.resumeData?.name || user.username,
        title: user.resumeData?.title || '',
        theme: user.theme || 'cyber',
        siteHtml: user.siteHtml
    });
});

app.get('/u/:slug', (req, res) => {
    const { slug } = req.params;
    const data = readUsers();
    const user = data.users.find(u => u.slug === slug);
    if (!user || !user.siteHtml) {
        return res.status(404).send(`<html><head><title>404</title></head><body style="display:flex;justify-content:center;align-items:center;height:100vh;font-family:sans-serif;background:#1a1a2e;color:#fff"><div style="text-align:center"><h1>404</h1><p>找不到该用户的作品集</p></div></body></html>`);
    }
    res.send(user.siteHtml);
});

app.get('/api/qr/generate', (req, res) => {
    const { url } = req.query;
    if (!url) return res.status(400).json({ error: '需要 url 参数' });
    res.json({ qrUrl: `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(url)}` });
});

// ==================== Start ====================
app.listen(PORT, () => {
    console.log(`
\ud83c\udfaf CyberCV 开发服务器已启动！
\ud83d\udd0d 本地访问: http://localhost:${PORT}
\ud83d\udcf1 手机访问: http://localhost:${PORT}
\ud83d\udd17 API: http://localhost:${PORT}/api
\ud83d\udd17 公开站点: http://localhost:${PORT}/u/你的slug
\ud83d\udd25 用户系统 + 公开站点已就绪
    `);
});
