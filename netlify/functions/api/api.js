const fetch = require('node-fetch');

const PROVIDERS = {
    baidu: {
        name: '百度文心一言',
        getAccessToken: async () => {
            const BAIDU_API_KEY = process.env.BAIDU_API_KEY;
            const BAIDU_SECRET_KEY = process.env.BAIDU_SECRET_KEY;
            
            const response = await fetch(
                `https://aip.baidubce.com/oauth/2.0/token?grant_type=client_credentials&client_id=${BAIDU_API_KEY}&client_secret=${BAIDU_SECRET_KEY}`,
                { method: 'POST' }
            );
            const data = await response.json();
            return data.access_token;
        },
        call: async (accessToken, prompt) => {
            const response = await fetch(
                `https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/chat/completions_pro?access_token=${accessToken}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        messages: [{ role: 'user', content: prompt }]
                    })
                }
            );
            const data = await response.json();
            
            if (data.error_code) {
                throw new Error(data.error_msg);
            }
            
            return data.result;
        }
    },
    
    openai: {
        name: 'OpenAI GPT',
        call: async (prompt) => {
            const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
            const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-3.5-turbo';
            
            const response = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${OPENAI_API_KEY}`
                },
                body: JSON.stringify({
                    model: OPENAI_MODEL,
                    messages: [{ role: 'user', content: prompt }],
                    temperature: 0.7
                })
            });
            
            const data = await response.json();
            
            if (data.error) {
                throw new Error(data.error.message || 'OpenAI API 错误');
            }
            
            return data.choices[0].message.content;
        }
    },
    
    anthropic: {
        name: 'Anthropic Claude',
        call: async (prompt) => {
            const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
            const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || 'claude-3-haiku-20240307';
            
            const response = await fetch('https://api.anthropic.com/v1/messages', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': ANTHROPIC_API_KEY,
                    'anthropic-version': '2023-06-01'
                },
                body: JSON.stringify({
                    model: ANTHROPIC_MODEL,
                    max_tokens: 1024,
                    messages: [{ role: 'user', content: prompt }]
                })
            });
            
            const data = await response.json();
            
            if (data.error) {
                throw new Error(data.error.message || 'Anthropic API 错误');
            }
            
            return data.content[0].text;
        }
    },
    
    google: {
        name: 'Google Gemini',
        call: async (prompt) => {
            const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
            const GOOGLE_MODEL = process.env.GOOGLE_MODEL || 'gemini-pro';
            
            const response = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${GOOGLE_MODEL}:generateContent?key=${GOOGLE_API_KEY}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: prompt }] }],
                        generationConfig: {
                            temperature: 0.7,
                            maxOutputTokens: 2048
                        }
                    })
                }
            );
            
            const data = await response.json();
            
            if (data.error) {
                throw new Error(data.error.message || 'Google API 错误');
            }
            
            return data.candidates[0].content.parts[0].text;
        }
    }
};

const PROMPT_TEMPLATE = `请优化以下简历内容，使其更专业、更有吸引力。请保持原有信息的真实性，优化语言表达，突出重点。请按JSON格式返回，包含name, title, phone, email, bio, skills, projects字段：

简历内容：
姓名: {name}
职位: {title}
电话: {phone}
邮箱: {email}
简介: {bio}
技能: {skills}
经历: {projects}`;

function buildPrompt(data) {
    return PROMPT_TEMPLATE
        .replace('{name}', data.name || '')
        .replace('{title}', data.title || '')
        .replace('{phone}', data.phone || '')
        .replace('{email}', data.email || '')
        .replace('{bio}', data.bio || '')
        .replace('{skills}', data.skills || '')
        .replace('{projects}', data.projects || '');
}

async function callProvider(providerName, prompt) {
    const provider = PROVIDERS[providerName];
    
    if (!provider) {
        throw new Error(`不支持的AI提供商: ${providerName}。支持的提供商: ${Object.keys(PROVIDERS).join(', ')}`);
    }
    
    if (providerName === 'baidu') {
        const accessToken = await provider.getAccessToken();
        if (!accessToken) {
            throw new Error('获取 Access Token 失败');
        }
        return await provider.call(accessToken, prompt);
    } else {
        return await provider.call(prompt);
    }
}

function getAvailableProviders() {
    const available = {};
    
    if (process.env.BAIDU_API_KEY && process.env.BAIDU_SECRET_KEY) {
        available.baidu = PROVIDERS.baidu.name;
    }
    if (process.env.OPENAI_API_KEY) {
        available.openai = PROVIDERS.openai.name;
    }
    if (process.env.ANTHROPIC_API_KEY) {
        available.anthropic = PROVIDERS.anthropic.name;
    }
    if (process.env.GOOGLE_API_KEY) {
        available.google = PROVIDERS.google.name;
    }
    
    return available;
}

exports.handler = async function(event, context) {
    if (event.httpMethod === 'OPTIONS') {
        return {
            statusCode: 200,
            headers: {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'Content-Type',
                'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
            },
            body: ''
        };
    }
    
    if (event.httpMethod === 'GET' && event.path.endsWith('/providers')) {
        return {
            statusCode: 200,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            body: JSON.stringify({ providers: getAvailableProviders() })
        };
    }
    
    if (event.httpMethod !== 'POST') {
        return {
            statusCode: 405,
            body: JSON.stringify({ error: 'Method not allowed' })
        };
    }

    try {
        const { name, title, phone, email, bio, skills, projects, provider } = JSON.parse(event.body);
        
        const selectedProvider = provider || 'baidu';
        const availableProviders = getAvailableProviders();
        
        if (!availableProviders[selectedProvider]) {
            const availableList = Object.entries(availableProviders)
                .map(([key, name]) => `${key}: ${name}`)
                .join(', ');
            return {
                statusCode: 400,
                body: JSON.stringify({ 
                    error: `当前未配置 ${PROVIDERS[selectedProvider]?.name || selectedProvider}，或未设置相应的API密钥。`,
                    available: availableProviders,
                    message: availableList ? `可用的AI提供商: ${availableList}` : '当前未配置任何AI提供商'
                })
            };
        }
        
        const prompt = buildPrompt({ name, title, phone, email, bio, skills, projects });
        const result = await callProvider(selectedProvider, prompt);

        return {
            statusCode: 200,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            body: JSON.stringify({ 
                result: result,
                provider: selectedProvider,
                providerName: PROVIDERS[selectedProvider].name
            })
        };
    } catch (error) {
        console.error(error);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: error.message || '服务器内部错误' })
        };
    }
};