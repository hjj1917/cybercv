
&lt;script&gt;
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';

    let parsedData = { name: '', title: '', phone: '', email: '', bio: '', skills: '', projects: '' };
    let finalHtmlCode = '';
    let currentTheme = 'dark';
    let availableProviders = {};
    let apiBaseUrl = '';

    // ============================================
    // 核心功能函数
    // ============================================
    
    function detectApiEnvironment() {
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            apiBaseUrl = '/api';
        } else {
            apiBaseUrl = '/.netlify/functions/api';
        }
        console.log('✅ API环境检测:', apiBaseUrl);
    }

    function switchView(viewName) {
        const sections = {
            upload: document.getElementById('upload-section'),
            loading: document.getElementById('loading'),
            edit: document.getElementById('edit-data-section'),
            preview: document.getElementById('preview-section')
        };
        
        Object.values(sections).forEach(el =&gt; {
            if (el) el.style.display = 'none';
        });
        
        if (sections[viewName]) {
            sections[viewName].style.display = 'flex';
            console.log('✅ 视图切换:', viewName);
        }
    }

    function showToast(msg) {
        const toast = document.getElementById('toast');
        const toastMsg = document.getElementById('toast-msg');
        toastMsg.textContent = msg;
        toast.classList.remove('translate-x-full', 'opacity-0');
        setTimeout(() =&gt; {
            toast.classList.add('translate-x-full', 'opacity-0');
        }, 2000);
    }

    async function loadAvailableProviders() {
        const select = document.getElementById('ai-provider-select');
        if (!select) return;
        
        try {
            const response = await fetch(apiBaseUrl + '/providers');
            const data = await response.json();
            availableProviders = data.providers || {};
            
            select.innerHTML = '';
            const providerKeys = Object.keys(availableProviders);
            
            if (providerKeys.length === 0) {
                select.innerHTML = '&lt;option value=""&gt;无可用AI引擎&lt;/option&gt;';
            } else {
                providerKeys.forEach(key =&gt; {
                    const option = document.createElement('option');
                    option.value = key;
                    option.textContent = availableProviders[key];
                    select.appendChild(option);
                });
            }
            console.log('✅ AI提供商加载完成');
        } catch (error) {
            select.innerHTML = '&lt;option value=""&gt;无可用AI引擎&lt;/option&gt;';
        }
    }

    // ============================================
    // 文件处理
    // ============================================
    
    async function readPdf(file) {
        const buffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({data: buffer}).promise;
        let text = '';
        for (let i = 1; i &lt;= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            text += content.items.map(item =&gt; item.str).join(' ') + '\n';
        }
        return text;
    }

    async function readDocx(file) {
        const buffer = await file.arrayBuffer();
        const res = await mammoth.extractRawText({arrayBuffer: buffer});
        return res.value;
    }

    function extractResumeData(text) {
        const data = {
            name: '', title: '', phone: '', email: '', 
            bio: '', skills: '', projects: ''
        };

        const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
        if (emailMatch) data.email = emailMatch[0];

        const phoneMatch = text.match(/1[3-9]\d{9}/);
        if (phoneMatch) data.phone = phoneMatch[0];

        const nameLines = text.split('\n').filter(line =&gt; line.trim().length &gt; 0);
        if (nameLines.length &gt; 0) {
            data.name = nameLines[0].trim();
            if (nameLines.length &gt; 1) data.title = nameLines[1].trim();
        }

        data.bio = data.bio || "专业技能扎实，具有丰富的项目经验。";
        data.skills = data.skills || "JavaScript, HTML, CSS";
        data.projects = data.projects || "- 项目一\n- 项目二";

        return data;
    }

    // ============================================
    // 网站生成
    // ============================================
    
    function generateSite() {
        const inputs = {
            name: document.getElementById('inp-name'),
            title: document.getElementById('inp-title'),
            phone: document.getElementById('inp-phone'),
            email: document.getElementById('inp-email'),
            bio: document.getElementById('inp-bio'),
            skills: document.getElementById('inp-skills'),
            projects: document.getElementById('inp-projects')
        };

        const name = inputs.name?.value || 'Developer';
        const title = inputs.title?.value || 'Engineer';
        const phone = inputs.phone?.value || '';
        const email = inputs.email?.value || '';
        const bio = inputs.bio?.value || '专业技能扎实，具有丰富的项目经验。';
        const skills = inputs.skills?.value.split(/[,，\n]/).filter(s =&gt; s.trim()) || [];
        const projects = inputs.projects?.value.split('\n').filter(line =&gt; line.trim()) || [];
        
        const skillsHtml = skills.map(s =&gt; '&lt;span class="tech-tag"&gt;' + s.trim() + '&lt;/span&gt;').join('');
        
        const projectsHtml = projects.map((project, index) =&gt; `
            &lt;div class="card project-card"&gt;
                &lt;div class="project-image"&gt;
                    &lt;i class="fa-solid fa-code"&gt;&lt;/i&gt;
                &lt;/div&gt;
                &lt;h3 class="project-title"&gt;项目 ${index + 1}&lt;/h3&gt;
                &lt;p class="project-description"&gt;${project.trim()}&lt;/p&gt;
                &lt;div class="project-tech"&gt;
                    &lt;span class="tech-tag"&gt;JavaScript&lt;/span&gt;
                    &lt;span class="tech-tag"&gt;Web&lt;/span&gt;
                &lt;/div&gt;
                &lt;a href="#" class="btn"&gt;查看详情&lt;/a&gt;
            &lt;/div&gt;
        `).join('');
        
        const html = `&lt;!DOCTYPE html&gt;
&lt;html lang="zh-CN"&gt;
&lt;head&gt;
    &lt;meta charset="UTF-8"&gt;
    &lt;meta name="viewport" content="width=device-width, initial-scale=1.0"&gt;
    &lt;title&gt;${name} - 个人作品集&lt;/title&gt;
    &lt;link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"&gt;
    &lt;style&gt;
        :root {
            --primary: #00f0ff;
            --secondary: #a855f7;
            --accent: #f43f5e;
            --dark: #0a0a12;
            --darker: #050508;
            --light: #e0e0e0;
            --glass-bg: rgba(255, 255, 255, 0.1);
            --glass-border: rgba(255, 255, 255, 0.2);
            --shadow: 0 0 20px rgba(0, 240, 255, 0.3);
        }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: 'Orbitron', sans-serif;
            background-color: var(--dark);
            color: var(--light);
            overflow-x: hidden;
            line-height: 1.6;
        }
        nav {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            background: var(--glass-bg);
            backdrop-filter: blur(10px);
            border-bottom: 1px solid var(--glass-border);
            z-index: 1000;
        }
        .nav-container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 1rem 2rem;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .logo {
            font-size: 1.5rem;
            font-weight: bold;
            background: linear-gradient(90deg, var(--primary), var(--secondary));
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .hero {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 2rem;
        }
        .hero-content {
            max-width: 1200px;
            text-align: center;
        }
        .hero h1 { font-size: 3rem; margin-bottom: 1rem; }
        .hero .subtitle { color: var(--primary); font-size: 1.5rem; margin-bottom: 1.5rem; }
        .hero .bio { margin-bottom: 2rem; }
        .section { padding: 4rem 2rem; max-width: 1200px; margin: 0 auto; }
        .section-title {
            font-size: 2rem;
            text-align: center;
            margin-bottom: 3rem;
            background: linear-gradient(90deg, var(--primary), var(--secondary));
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .projects { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 2rem; }
        .card {
            background: var(--glass-bg);
            border: 1px solid var(--glass-border);
            border-radius: 10px;
            padding: 2rem;
            transition: all 0.3s ease;
        }
        .card:hover { transform: translateY(-10px); box-shadow: var(--shadow); }
        .project-image {
            width: 100%;
            height: 150px;
            background: linear-gradient(135deg, var(--primary), var(--secondary));
            border-radius: 5px;
            margin-bottom: 1rem;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 3rem;
            color: var(--dark);
        }
        .project-title { font-size: 1.3rem; font-weight: bold; margin-bottom: 1rem; }
        .tech-tag {
            display: inline-block;
            background: var(--glass-bg);
            border: 1px solid var(--glass-border);
            padding: 0.3rem 0.8rem;
            border-radius: 15px;
            margin: 0.2rem;
            font-size: 0.8rem;
            color: var(--primary);
        }
        .btn {
            display: inline-block;
            margin-top: 1rem;
            padding: 0.8rem 2rem;
            border: 1px solid var(--primary);
            background: transparent;
            color: var(--primary);
            border-radius: 5px;
            text-decoration: none;
            font-weight: bold;
        }
        .btn:hover { background: var(--primary); color: var(--dark); }
        footer {
            background: var(--darker);
            padding: 3rem 2rem;
            text-align: center;
            border-top: 1px solid var(--glass-border);
        }
    &lt;/style&gt;
&lt;/head&gt;
&lt;body&gt;
    &lt;nav&gt;
        &lt;div class="nav-container"&gt;
            &lt;div class="logo"&gt;${name}.Portfolio&lt;/div&gt;
        &lt;/div&gt;
    &lt;/nav&gt;
    &lt;section class="hero"&gt;
        &lt;div class="hero-content"&gt;
            &lt;h1&gt;${name}&lt;/h1&gt;
            &lt;p class="subtitle"&gt;${title}&lt;/p&gt;
            &lt;p class="bio"&gt;${bio}&lt;/p&gt;
            &lt;div style="margin: 2rem 0;"&gt;${skillsHtml}&lt;/div&gt;
            &lt;a href="#projects" class="btn"&gt;查看项目&lt;/a&gt;
        &lt;/div&gt;
    &lt;/section&gt;
    &lt;section class="section" id="projects"&gt;
        &lt;h2 class="section-title"&gt;项目&lt;/h2&gt;
        &lt;div class="projects"&gt;${projectsHtml || `&lt;div class="card"&gt;&lt;div class="project-image"&gt;&lt;i class="fa-solid fa-code"&gt;&lt;/i&gt;&lt;/div&gt;&lt;h3 class="project-title"&gt;示例项目&lt;/h3&gt;&lt;p class="project-description"&gt;项目描述&lt;/p&gt;&lt;/div&gt;`}&lt;/div&gt;
    &lt;/section&gt;
    &lt;footer&gt;
        &lt;p&gt;© 2026 ${name}. All rights reserved.&lt;/p&gt;
    &lt;/footer&gt;
&lt;/body&gt;
&lt;/html&gt;`;
        
        finalHtmlCode = html;
        document.getElementById('preview-frame').srcdoc = html;
        switchView('preview');
        showToast('网站生成成功！');
    }

    // ============================================
    // AI优化功能
    // ============================================
    
    async function optimizeWithAI() {
        const selectedProvider = document.getElementById('ai-provider-select')?.value;
        if (!selectedProvider || selectedProvider === '') {
            generateSite();
            return;
        }
        
        const inputs = {
            name: document.getElementById('inp-name'),
            title: document.getElementById('inp-title'),
            phone: document.getElementById('inp-phone'),
            email: document.getElementById('inp-email'),
            bio: document.getElementById('inp-bio'),
            skills: document.getElementById('inp-skills'),
            projects: document.getElementById('inp-projects')
        };
        
        const name = inputs.name?.value || '';
        const title = inputs.title?.value || '';
        const phone = inputs.phone?.value || '';
        const email = inputs.email?.value || '';
        const bio = inputs.bio?.value || '';
        const skills = inputs.skills?.value || '';
        const projects = inputs.projects?.value || '';
        
        switchView('loading');
        
        try {
            const response = await fetch(apiBaseUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, title, phone, email, bio, skills, projects, provider: selectedProvider })
            });
            
            const data = await response.json();
            
            if (data.error) {
                showToast(data.error);
                switchView('edit');
                return;
            }
            
            if (data.result) {
                try {
                    const optimizedData = JSON.parse(data.result);
                    if (inputs.name) inputs.name.value = optimizedData.name || name;
                    if (inputs.title) inputs.title.value = optimizedData.title || title;
                    if (inputs.phone) inputs.phone.value = optimizedData.phone || phone;
                    if (inputs.email) inputs.email.value = optimizedData.email || email;
                    if (inputs.bio) inputs.bio.value = optimizedData.bio || bio;
                    if (inputs.skills) inputs.skills.value = Array.isArray(optimizedData.skills) ? optimizedData.skills.join(', ') : (optimizedData.skills || skills);
                    if (inputs.projects) inputs.projects.value = Array.isArray(optimizedData.projects) ? optimizedData.projects.join('\n') : (optimizedData.projects || projects);
                    showToast('优化完成！');
                } catch (e) {
                    showToast('优化成功！');
                }
            }
            switchView('edit');
        } catch (error) {
            console.error('AI优化失败', error);
            showToast('直接生成模式');
            generateSite();
        }
    }

    // ============================================
    // 下载和复制
    // ============================================
    
    function copyCode() {
        if (!finalHtmlCode) {
            showToast('请先生成网站');
            return;
        }
        const el = document.createElement('textarea');
        el.value = finalHtmlCode;
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        showToast('代码已复制');
    }

    function downloadFile() {
        if (!finalHtmlCode) {
            showToast('请先生成网站');
            return;
        }
        const blob = new Blob([finalHtmlCode], {type: 'text/html'});
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'portfolio.html';
        a.click();
        showToast('文件下载中');
    }

    // ============================================
    // 主初始化
    // ============================================
    
    window.onload = function() {
        console.log('🚀 CyberCV 加载中...');
        
        detectApiEnvironment();
        
        setTimeout(() =&gt; {
            loadAvailableProviders();
            bindEvents();
            switchView('upload');
            console.log('✅ 系统初始化完成');
        }, 100);
    };

    function bindEvents() {
        // 选择文件按钮
        const selectFileBtn = document.getElementById('select-file-btn');
        const fileInput = document.getElementById('file-input');
        
        if (selectFileBtn) {
            selectFileBtn.onclick = function(e) {
                e.preventDefault();
                e.stopPropagation();
                console.log('📂 选择文件按钮点击');
                if (fileInput) fileInput.click();
            };
        }

        // 文件选择变化
        if (fileInput) {
            fileInput.onchange = async function(e) {
                if (!e.target.files.length) return;
                const file = e.target.files[0];
                switchView('loading');
                
                try {
                    let text = '';
                    const ext = file.name.split('.').pop().toLowerCase();
                    
                    if (ext === 'txt') {
                        text = await file.text();
                    } else if (ext === 'pdf') {
                        text = await readPdf(file);
                    } else if (ext === 'docx') {
                        text = await readDocx(file);
                    }
                    
                    parsedData = extractResumeData(text);
                    
                    const inputs = {
                        name: document.getElementById('inp-name'),
                        title: document.getElementById('inp-title'),
                        phone: document.getElementById('inp-phone'),
                        email: document.getElementById('inp-email'),
                        bio: document.getElementById('inp-bio'),
                        skills: document.getElementById('inp-skills'),
                        projects: document.getElementById('inp-projects')
                    };
                    
                    Object.keys(inputs).forEach(k =&gt; {
                        if (inputs[k]) inputs[k].value = parsedData[k] || '';
                    });
                    
                    setTimeout(() =&gt; switchView('edit'), 500);
                } catch (err) {
                    console.error('解析失败', err);
                    showToast('解析失败');
                    switchView('upload');
                }
            };
        }

        // 拖拽上传
        const dropZone = document.getElementById('drop-zone');
        if (dropZone) {
            dropZone.ondragover = function(e) {
                e.preventDefault();
                dropZone.classList.add('dragover');
            };
            dropZone.ondragleave = function() {
                dropZone.classList.remove('dragover');
            };
            dropZone.ondrop = function(e) {
                e.preventDefault();
                dropZone.classList.remove('dragover');
                if (e.dataTransfer.files.length &gt; 0 &amp;&amp; fileInput) {
                    fileInput.files = e.dataTransfer.files;
                    fileInput.dispatchEvent(new Event('change'));
                }
            };
        }

        // 重新上传按钮
        const resetBtn = document.getElementById('reset-btn');
        if (resetBtn) {
            resetBtn.onclick = function(e) {
                e.preventDefault();
                console.log('🔄 重新上传按钮点击');
                if (fileInput) fileInput.value = '';
                switchView('upload');
            };
        }

        // 生成按钮
        const generateBtn = document.getElementById('generate-btn');
        if (generateBtn) {
            generateBtn.onclick = function(e) {
                e.preventDefault();
                console.log('✨ 生成按钮点击');
                const selectedProvider = document.getElementById('ai-provider-select')?.value;
                if (selectedProvider &amp;&amp; selectedProvider !== '') {
                    optimizeWithAI();
                } else {
                    generateSite();
                }
            };
        }

        // 复制按钮
        const copyBtn = document.getElementById('copy-btn');
        if (copyBtn) {
            copyBtn.onclick = function(e) {
                e.preventDefault();
                console.log('📋 复制按钮点击');
                copyCode();
            };
        }

        // 下载按钮
        const downloadBtn = document.getElementById('download-btn');
        if (downloadBtn) {
            downloadBtn.onclick = function(e) {
                e.preventDefault();
                console.log('⬇️ 下载按钮点击');
                downloadFile();
            };
        }

        console.log('✅ 所有按钮事件绑定完成');
    }
&lt;/script&gt;

