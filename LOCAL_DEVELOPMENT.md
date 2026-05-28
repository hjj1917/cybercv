# CyberCV 本地开发指南

## 🚀 快速开始

### 1. 安装依赖

首先，在项目根目录运行以下命令安装依赖：

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 文件并创建 `.env` 文件：

```bash
# Windows
copy .env.example .env

# macOS / Linux
cp .env.example .env
```

然后编辑 `.env` 文件，填入你的API密钥：

```env
# 百度文心一言
BAIDU_API_KEY=你的百度API密钥
BAIDU_SECRET_KEY=你的百度Secret密钥

# OpenAI GPT（可选）
OPENAI_API_KEY=你的OpenAI密钥

# Anthropic Claude（可选）
ANTHROPIC_API_KEY=你的Anthropic密钥

# Google Gemini（可选）
GOOGLE_API_KEY=你的Google密钥
```

### 3. 启动服务器

#### 开发模式（热重载）
```bash
npm run dev
```

#### 生产模式
```bash
npm start
```

### 4. 访问应用

打开浏览器访问：http://localhost:3000

---

## 📋 API密钥获取指南

### 百度文心一言

1. 访问 [百度智能云控制台](https://console.bce.baidu.com/)
2. 注册/登录账号
3. 创建应用，获取 `API Key` 和 `Secret Key`
4. 开通文心一言服务

### OpenAI GPT

1. 访问 [OpenAI Platform](https://platform.openai.com/)
2. 注册/登录账号
3. 在 [API Keys](https://platform.openai.com/api-keys) 页面创建密钥
4. 注意：需要绑定支付方式才能使用

### Anthropic Claude

1. 访问 [Anthropic Console](https://console.anthropic.com/)
2. 注册/登录账号
3. 在 [API Keys](https://console.anthropic.com/settings/keys) 页面创建密钥
4. 注意：需要先加入等待列表

### Google Gemini

1. 访问 [Google AI Studio](https://makersuite.google.com/)
2. 注册/登录Google账号
3. 点击 "Get API Key" 创建密钥
4. 或者访问 [Google Cloud Console](https://console.cloud.google.com/) 创建项目启用 Gemini API

---

## 🧪 测试API

服务器启动后，你可以测试API端点：

### 查看可用提供商
```bash
curl http://localhost:3000/api/providers
```

响应示例：
```json
{
  "providers": {
    "baidu": "百度文心一言",
    "openai": "OpenAI GPT"
  }
}
```

### 测试AI优化功能
```bash
curl -X POST http://localhost:3000/api \
  -H "Content-Type: application/json" \
  -d '{
    "name": "张三",
    "title": "前端工程师",
    "bio": "有3年前端开发经验",
    "skills": "JavaScript, React, Vue",
    "projects": "电商网站、后台管理系统",
    "provider": "baidu"
  }'
```

---

## 🔧 本地开发说明

### 项目结构

```
├── server.js          # 本地开发服务器
├── netlify/
│   └── functions/
│       └── api/
│           └── api.js # Netlify Functions（部署用）
├── public/
│   └── index.html     # 前端页面
├── .env               # 环境变量（不提交到git）
├── .env.example       # 环境变量示例
└── package.json
```

### 工作原理

1. **本地开发**：使用 `server.js` 运行Express服务器
2. **生产部署**：Netlify Functions 自动运行 `netlify/functions/api/api.js`

两个服务器提供相同的API接口，前端代码会自动适配。

### 热重载

使用 `npm run dev` 启动时，代码修改后会自动重启服务器。

---

## ❗ 常见问题

### 1. 端口被占用

如果3000端口被占用，可以修改 `.env` 文件中的 `PORT` 值：

```env
PORT=3001
```

然后访问：http://localhost:3001

### 2. API密钥无效

- 检查 `.env` 文件是否正确配置
- 确保密钥格式正确，没有多余空格
- 确认API服务已开通（如百度需要开通文心一言服务）

### 3. 跨域问题

本地服务器已配置CORS，如遇跨域问题，请检查：
- 浏览器控制台是否有错误信息
- `.env` 文件是否正确加载

### 4. node-fetch 版本问题

项目使用 `node-fetch@3.x`，此版本仅适用于ES模块。如遇问题，可降级到2.x：

```bash
npm uninstall node-fetch
npm install node-fetch@2
```

---

## 📝 提示

- **安全提示**：永远不要将 `.env` 文件提交到Git仓库
- **密钥管理**：生产环境建议使用Netlify的环境变量功能
- **测试建议**：本地测试通过后再部署到生产环境
- **费用注意**：使用AI API会产生费用，请注意各平台的定价

---

## 🎯 下一步

1. 配置至少一个AI提供商的API密钥
2. 运行 `npm run dev` 启动本地服务器
3. 访问 http://localhost:3000 测试功能
4. 测试通过后部署到Netlify

祝你开发愉快！🎉
