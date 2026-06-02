(function () {
  const STORAGE_KEY = "dify_chatflow_settings";
  const CONVERSATIONS_KEY = "dify_conversations";
  const ACTIVE_CONV_KEY = "dify_active_conversation";

  const QUESTIONNAIRE_KEYWORDS = ["腰背疼", "腰背痛", "腰疼", "背疼", "腰背疼痛", "背有点疼", "背有点痛", "腰有点疼", "腰有点痛", "背痛", "腰痛", "晨僵", "关节疼", "关节痛", "足跟痛", "脚底疼", "膝盖肿痛", "做自测", "做问卷", "评估症状", "症状自测"];

  const FOLLOWUP_ITEMS = [
    { question: "请问这种腰痛持续超过 3 个月了吗？", answer: "是" },
    { question: "除了腰背，足跟、脚底或膝盖有没有反复肿痛？", answer: "是" },
    { question: "眼睛有没有突然红过、怕光、流泪，甚至视力模糊？", answer: "是" },
    { question: "直系亲属里有没有人确诊强直或长期不明原因腰背痛的？", answer: "是" },
  ];

  const QUESTIONNAIRE_ITEMS = [
    { question: "疼痛与僵硬的时间规律？", answer: "白天越累越痛，晚上躺下最舒服" },
    { question: "运动后的反应？", answer: "运动、活动、洗热水澡后，腰背反而变轻" },
    { question: "疼痛的具体部位？", answer: "仅腰部正中肌肉酸痛，按压有痛点" },
    { question: "晨僵持续时间是什么？", answer: "小于 10 分钟或完全没有晨僵" },
    { question: "胸廓活动度变化？", answer: "与以前相比无变化" },
    { question: "是否有跟腱、足底或膝盖肿胀等状况？", answer: "无此类症状" },
    { question: "眼部症状是什么？", answer: "突发单眼充血、畏光、流泪、视物模糊" },
    { question: "是否伴随皮肤或肠道问题呢？", answer: "有长期慢性腹泻、腹痛病史" },
    { question: "请问您具体的发病年龄与性别是什么呢？", answer: "45 岁后才出现腰痛" },
    { question: "是否有病例家族史呢？", answer: "父母或兄弟姐妹确诊强直性脊柱炎" },
    { question: "药物反应？", answer: "服用布洛芬、塞来昔布等消炎止痛药后，没有明显不适" },
  ];

  const elements = {
    messages: document.getElementById("messages"),
    userInput: document.getElementById("user-input"),
    sendBtn: document.getElementById("send-btn"),
    settingsBtn: document.getElementById("settings-btn"),
    settingsPanel: document.getElementById("settings-panel"),
    saveSettings: document.getElementById("save-settings"),
    closeSettings: document.getElementById("close-settings"),
    apiBaseUrl: document.getElementById("api-base-url"),
    apiKey: document.getElementById("api-key"),
    userId: document.getElementById("user-id"),
    chatContainer: document.getElementById("chat-container"),
    sidebar: document.getElementById("sidebar"),
    conversationList: document.getElementById("conversation-list"),
    newChatBtn: document.getElementById("new-chat-btn"),
    toggleSidebarBtn: document.getElementById("toggle-sidebar-btn"),
  };

  let settings = loadSettings();
  let isStreaming = false;
  let currentController = null;

  let conversations = loadConversations();
  let activeConvId = localStorage.getItem(ACTIVE_CONV_KEY) || null;

  init();

  function init() {
    fillSettingsForm();
    bindEvents();

    if (!activeConvId || !conversations[activeConvId]) {
      createNewConversation();
    } else {
      renderConversationList();
      loadConversation(activeConvId);
    }
  }

  function loadSettings() {
    const DIFY_API = "https://api.dify.anspire.cn/v1";
    const DIFY_KEY = "app-aYOxkCYuvVnG8VZB0RikWJ63";
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.apiBaseUrl === "https://api.dify.ai/v1" || !saved.apiKey) {
          saved.apiBaseUrl = DIFY_API;
          saved.apiKey = DIFY_KEY;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
        }
        return saved;
      }
    } catch (_) {}
    return {
      apiBaseUrl: DIFY_API,
      apiKey: DIFY_KEY,
      userId: "user-" + Math.random().toString(36).substring(2, 8),
    };
  }

  function saveSettingsToStorage() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }

  function fillSettingsForm() {
    elements.apiBaseUrl.value = settings.apiBaseUrl || "";
    elements.apiKey.value = settings.apiKey || "";
    elements.userId.value = settings.userId || "";
  }

  function loadConversations() {
    try {
      const raw = localStorage.getItem(CONVERSATIONS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {};
  }

  function saveConversations() {
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
  }

  function getActiveConversation() {
    return conversations[activeConvId] || null;
  }

  function createNewConversation() {
    var id = "conv_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6);
    conversations[id] = {
      id: id,
      title: "新对话",
      difyConversationId: "",
      messages: [
        {
          role: "assistant",
          html: "欢迎使用三生智能助手，请描述您遇到的问题，这边会为您进行分析解答",
        },
      ],
      createdAt: Date.now(),
    };
    activeConvId = id;
    saveConversations();
    localStorage.setItem(ACTIVE_CONV_KEY, activeConvId);
    renderConversationList();
    renderMessages();
  }

  function switchConversation(id) {
    if (id === activeConvId) return;
    saveCurrentMessages();
    activeConvId = id;
    localStorage.setItem(ACTIVE_CONV_KEY, activeConvId);
    renderConversationList();
    loadConversation(id);
  }

  function deleteConversation(id) {
    delete conversations[id];
    saveConversations();
    if (id === activeConvId) {
      var keys = Object.keys(conversations);
      if (keys.length > 0) {
        switchConversation(keys[keys.length - 1]);
      } else {
        createNewConversation();
      }
    } else {
      renderConversationList();
    }
  }

  function saveCurrentMessages() {
    if (!activeConvId || !conversations[activeConvId]) return;
    var msgElements = elements.messages.querySelectorAll(".message");
    var msgs = [];
    msgElements.forEach(function (el) {
      var role = el.classList.contains("user") ? "user" : "assistant";
      var bubble = el.querySelector(".message-bubble");
      msgs.push({
        role: role,
        html: bubble ? bubble.innerHTML : "",
      });
    });
    conversations[activeConvId].messages = msgs;
    saveConversations();
  }

  function loadConversation(id) {
    var conv = conversations[id];
    if (!conv) return;
    renderMessages();
  }

  function renderMessages() {
    elements.messages.innerHTML = "";
    var conv = getActiveConversation();
    if (!conv) return;

    conv.messages.forEach(function (msg) {
      var wrapper = document.createElement("div");
      wrapper.className = "message " + msg.role;

      var avatar = document.createElement("div");
      avatar.className = "message-avatar";
      avatar.textContent = msg.role === "user" ? "U" : "AI";

      var bubble = document.createElement("div");
      bubble.className = "message-bubble";
      bubble.innerHTML = msg.html;

      wrapper.appendChild(avatar);
      wrapper.appendChild(bubble);
      elements.messages.appendChild(wrapper);
    });

    scrollToBottom();
  }

  function renderConversationList() {
    elements.conversationList.innerHTML = "";
    var sortedKeys = Object.keys(conversations).sort(function (a, b) {
      return (conversations[b].createdAt || 0) - (conversations[a].createdAt || 0);
    });

    sortedKeys.forEach(function (id) {
      var conv = conversations[id];
      var li = document.createElement("li");
      li.className = "conversation-item" + (id === activeConvId ? " active" : "");
      li.dataset.id = id;

      var title = document.createElement("span");
      title.className = "conversation-title";
      title.textContent = conv.title || "新对话";

      var deleteBtn = document.createElement("button");
      deleteBtn.className = "conversation-delete";
      deleteBtn.title = "删除";
      deleteBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

      li.addEventListener("click", function (e) {
        if (e.target.closest(".conversation-delete")) return;
        switchConversation(id);
      });

      deleteBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        deleteConversation(id);
      });

      li.appendChild(title);
      li.appendChild(deleteBtn);
      elements.conversationList.appendChild(li);
    });
  }

  function updateConversationTitle(firstMsg) {
    var conv = getActiveConversation();
    if (!conv) return;
    var title = firstMsg.length > 20 ? firstMsg.substring(0, 20) + "..." : firstMsg;
    conv.title = title;
    saveConversations();
    renderConversationList();
  }

  function bindEvents() {
    elements.sendBtn.addEventListener("click", handleSend);
    elements.userInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    });
    elements.userInput.addEventListener("input", autoResize);

    elements.settingsBtn.addEventListener("click", showSettings);
    elements.closeSettings.addEventListener("click", hideSettings);
    elements.saveSettings.addEventListener("click", function () {
      settings.apiBaseUrl = elements.apiBaseUrl.value.trim().replace(/\/+$/, "");
      settings.apiKey = elements.apiKey.value.trim();
      settings.userId = elements.userId.value.trim() || settings.userId;
      saveSettingsToStorage();
      hideSettings();
    });

    elements.settingsPanel.addEventListener("click", function (e) {
      if (e.target === elements.settingsPanel) hideSettings();
    });

    elements.newChatBtn.addEventListener("click", function () {
      saveCurrentMessages();
      createNewConversation();
    });

    elements.toggleSidebarBtn.addEventListener("click", function () {
      elements.sidebar.classList.toggle("collapsed");
    });
  }

  function autoResize() {
    const el = elements.userInput;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  }

  function showSettings() {
    elements.settingsPanel.classList.remove("hidden");
  }

  function hideSettings() {
    elements.settingsPanel.classList.add("hidden");
  }

  function isQuestionnaireTrigger(query) {
    return QUESTIONNAIRE_KEYWORDS.some(function (kw) {
      return query.includes(kw);
    });
  }

  function showLoadingHint(el, text) {
    if (!el || !el.bubble) return;
    el.bubble.innerHTML = '<div class="loading-hint">'
      + '<div class="loading-spinner"></div>'
      + '<span class="loading-text">' + text + '</span>'
      + '</div>';
    scrollToBottom();
  }

  function removeLoadingHint(el) {
    if (!el || !el.bubble) return;
    el.bubble.innerHTML = "";
  }

  function showQuestionnaireConfirm(assistantEl, attempt) {
    attempt = attempt || 1;
    var bubble = assistantEl.bubble;
    bubble.innerHTML = "";

    var msgText = document.createElement("div");
    msgText.className = "confirm-text";
    if (attempt === 1) {
      msgText.textContent = "好的，我明白了。为了更好评估您的症状，我想先和您做一个更简短的自测问答，您这边方便配合一下吗？";
    } else {
      msgText.textContent = "这个自测问答只需要 1-2 分钟，能帮助您快速了解目前的症状风险，建议还是配合做一下哦。";
    }
    bubble.appendChild(msgText);

    var actions = document.createElement("div");
    actions.className = "confirm-actions";

    var acceptBtn = document.createElement("button");
    acceptBtn.type = "button";
    acceptBtn.className = "btn btn-primary";
    acceptBtn.textContent = "方便";
    acceptBtn.addEventListener("click", function () {
      showQuestionnaire(assistantEl);
    });

    var rejectBtn = document.createElement("button");
    rejectBtn.type = "button";
    rejectBtn.className = "btn btn-secondary";
    rejectBtn.textContent = "暂不方便";
    rejectBtn.addEventListener("click", function () {
      showQuestionnaireConfirm(assistantEl, attempt + 1);
    });

    actions.appendChild(acceptBtn);
    actions.appendChild(rejectBtn);
    bubble.appendChild(actions);
    scrollToBottom();
    saveCurrentMessages();
  }

  function showQuestionnaire(reuseEl) {
    var assistantEl = reuseEl || appendMessage("assistant", "", false);
    var bubble = assistantEl.bubble;
    bubble.innerHTML = "";

    var header = document.createElement("div");
    header.className = "questionnaire-header";
    header.textContent = "症状信息调查表";
    bubble.appendChild(header);

    var form = document.createElement("form");
    form.className = "questionnaire-form";
    form.addEventListener("submit", function (e) { e.preventDefault(); });

    QUESTIONNAIRE_ITEMS.forEach(function (item, idx) {
      var field = document.createElement("div");
      field.className = "questionnaire-field";

      var label = document.createElement("label");
      label.className = "questionnaire-label";
      label.textContent = (idx + 1) + ". " + item.question;

      var input = document.createElement("input");
      input.type = "text";
      input.className = "questionnaire-input";
      input.value = item.answer;
      input.name = "q" + idx;
      input.placeholder = "请输入...";

      field.appendChild(label);
      field.appendChild(input);
      form.appendChild(field);
    });

    var actions = document.createElement("div");
    actions.className = "questionnaire-actions";

    var submitBtn = document.createElement("button");
    submitBtn.type = "button";
    submitBtn.className = "btn btn-primary";
    submitBtn.textContent = "提交问卷";
    submitBtn.addEventListener("click", function () {
      handleQuestionnaireSubmit(form, assistantEl);
    });

    actions.appendChild(submitBtn);
    form.appendChild(actions);
    bubble.appendChild(form);
    assistantEl.wrapper.scrollIntoView({ behavior: "smooth", block: "start" });
    saveCurrentMessages();
  }

  function handleQuestionnaireSubmit(form, assistantEl) {
    var bubble = assistantEl.bubble;
    showLoadingHint(assistantEl, "正在分析您的情况");

    setTimeout(function () {
      removeLoadingHint(assistantEl);

      var resultHTML = '<div class="risk-result">'
        + '<div class="risk-level">中等风险，需临床鉴别</div>'
        + '<div class="risk-section">'
        + '<div class="risk-label">解读：</div>'
        + '<div class="risk-text">存在炎症性腰痛特征（夜间痛、活动后缓解），但临床表现不完全典型。</div>'
        + '</div>'
        + '<div class="risk-section">'
        + '<div class="risk-label">建议：</div>'
        + '<div class="risk-text">建议线下就诊风湿免疫科。就诊前请务必拍一张骶髂关节 X 光片（骨盆正位片），这是诊断 AS 的"门槛检查"。</div>'
        + '</div>'
        + '</div>';

      bubble.innerHTML = resultHTML;
      scrollToBottom();

      showFollowUpQuestionnaire();
    }, 2000);
  }

  function showFollowUpQuestionnaire() {
    var assistantEl = appendMessage("assistant", "", false);
    var bubble = assistantEl.bubble;
    bubble.innerHTML = "";

    var header = document.createElement("div");
    header.className = "questionnaire-header";
    header.textContent = "这边接下来还有一些细节希望和您确认";
    bubble.appendChild(header);

    var form = document.createElement("form");
    form.className = "questionnaire-form followup-form";
    form.addEventListener("submit", function (e) { e.preventDefault(); });

    FOLLOWUP_ITEMS.forEach(function (item, idx) {
      var field = document.createElement("div");
      field.className = "followup-field";

      var label = document.createElement("div");
      label.className = "followup-question";
      label.textContent = (idx + 1) + ". " + item.question;

      var options = document.createElement("div");
      options.className = "followup-options";

      ["是", "否"].forEach(function (opt) {
        var radioId = "fq" + idx + "_" + opt;
        var radioWrap = document.createElement("label");
        radioWrap.className = "followup-radio";
        radioWrap.setAttribute("for", radioId);

        var radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "fq" + idx;
        radio.id = radioId;
        radio.value = opt;
        if (opt === item.answer) radio.checked = true;

        var radioLabel = document.createElement("span");
        radioLabel.textContent = opt;

        radioWrap.appendChild(radio);
        radioWrap.appendChild(radioLabel);
        options.appendChild(radioWrap);
      });

      field.appendChild(label);
      field.appendChild(options);
      form.appendChild(field);
    });

    var actions = document.createElement("div");
    actions.className = "questionnaire-actions";

    var submitBtn = document.createElement("button");
    submitBtn.type = "button";
    submitBtn.className = "btn btn-primary";
    submitBtn.textContent = "确认提交";
    submitBtn.addEventListener("click", function () {
      handleFollowUpSubmit(form, assistantEl);
    });

    actions.appendChild(submitBtn);
    form.appendChild(actions);
    bubble.appendChild(form);
    scrollToBottom();
    saveCurrentMessages();
  }

  function handleFollowUpSubmit(form, assistantEl) {
    var bubble = assistantEl.bubble;
    showLoadingHint(assistantEl, "正在生成分析结果");

    setTimeout(function () {
      removeLoadingHint(assistantEl);

      var resultHTML = '<div class="analysis-result">'
        + '<div class="analysis-header">病程评估</div>'
        + '<div class="analysis-section">'
        + '<div class="analysis-text">AS诊断标准要求症状持续≥3个月，短于3个月可能仅为急性劳损。</div>'
        + '</div>'
        + '<div class="analysis-header">体征筛查</div>'
        + '<div class="analysis-section">'
        + '<div class="analysis-text">需重点筛查附着点炎，这是AS区别于机械性腰痛的特征性表现。</div>'
        + '</div>'
        + '<div class="analysis-header">眼部警示</div>'
        + '<div class="analysis-section">'
        + '<div class="analysis-text">虹膜炎与AS高度相关，若出现眼部症状需紧急进行眼科会诊。</div>'
        + '</div>'
        + '<div class="analysis-header">家族史参考</div>'
        + '<div class="analysis-section">'
        + '<div class="analysis-text">HLA-B27具有遗传倾向，阳性家族史将大幅增加诊断权重。</div>'
        + '</div>'
        + '</div>';

      bubble.innerHTML = resultHTML;
      scrollToBottom();
      saveCurrentMessages();
    }, 2000);
  }

  async function handleSend() {
    var query = elements.userInput.value.trim();
    if (!query || isStreaming) return;

    elements.userInput.value = "";
    elements.userInput.style.height = "auto";

    var conv = getActiveConversation();
    var hasUserMsg = conv && conv.messages.some(function (m) { return m.role === "user"; });
    if (!hasUserMsg) {
      updateConversationTitle(query);
    }

    appendMessage("user", query);
    saveCurrentMessages();

    if (isQuestionnaireTrigger(query)) {
      var loadingEl = appendMessage("assistant", "", false);
      showLoadingHint(loadingEl, "正在分析您的症状...");
      saveCurrentMessages();

      setTimeout(function () {
        removeLoadingHint(loadingEl);
        showQuestionnaireConfirm(loadingEl, 1);
      }, 1500);
      return;
    }

    var assistantEl = appendMessage("assistant", "", true);
    saveCurrentMessages();

    isStreaming = true;
    elements.sendBtn.disabled = true;

    try {
      await streamChat(query, assistantEl);
    } catch (err) {
      if (err.name !== "AbortError") {
        updateAssistantMessage(assistantEl, "请求失败: " + err.message, true);
      }
    } finally {
      isStreaming = false;
      elements.sendBtn.disabled = false;
      removeTypingIndicator(assistantEl);
      saveCurrentMessages();
    }
  }

  async function streamChat(query, assistantEl) {
    currentController = new AbortController();

    var conv = getActiveConversation();
    var difyConvId = conv ? conv.difyConversationId : "";

    const url = settings.apiBaseUrl + "/chat-messages";
    const body = {
      inputs: {},
      query: query,
      response_mode: "streaming",
      user: settings.userId,
      auto_generate_name: true,
    };

    if (difyConvId) {
      body.conversation_id = difyConvId;
    }

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + settings.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: currentController.signal,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error("HTTP " + response.status + ": " + text);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullAnswer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith("data:")) continue;

        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr) continue;

        try {
          const event = JSON.parse(jsonStr);
          handleSSEEvent(event, assistantEl);
          if (event.event === "message" || event.event === "agent_message") {
            fullAnswer += event.answer || "";
            updateAssistantMessage(assistantEl, fullAnswer);
          }
          if (event.event === "message_end") {
            if (event.conversation_id && conv) {
              conv.difyConversationId = event.conversation_id;
              saveConversations();
            }
          }
        } catch (_) {}
      }
    }
  }

  function handleSSEEvent(event, assistantEl) {
    switch (event.event) {
      case "message":
      case "agent_message":
        break;
      case "message_end":
        break;
      case "error":
        updateAssistantMessage(
          assistantEl,
          "API 错误: " + (event.message || "未知错误"),
          true
        );
        break;
      case "message_replace":
        break;
      default:
        break;
    }
  }

  function appendMessage(role, content, showTyping) {
    const wrapper = document.createElement("div");
    wrapper.className = "message " + role;

    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = role === "user" ? "U" : "AI";

    const bubble = document.createElement("div");
    bubble.className = "message-bubble";

    if (showTyping) {
      bubble.innerHTML =
        '<div class="typing-indicator"><span></span><span></span><span></span></div>';
    } else if (content) {
      bubble.innerHTML = role === "user" ? escapeHtml(content) : mdToHtml(content);
    }

    wrapper.appendChild(avatar);
    wrapper.appendChild(bubble);
    elements.messages.appendChild(wrapper);
    scrollToBottom();

    return { wrapper, bubble };
  }

  function escapeHtml(text) {
    var div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  function mdToHtml(text) {
    if (!text) return "";
    var html = text;
    html = html.replace(/<think>[\s\S]*?<\/think>/gi, "");
    html = html.replace(/^```[\w]*\n?/gm, "").replace(/\n?```$/gm, "");
    html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/\*(.+?)\*/g, "<em>$1</em>");
    html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
    html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, function (match, alt, src) {
      if (src.includes('upload.dify.anspire.cn')) {
        src = '/api/proxy-image?url=' + encodeURIComponent(src);
      }
      return '<img src="' + src + '" alt="' + alt + '">';
    });
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    html = html.replace(/^#{1,6}\s+(.+)$/gm, "<h4>$1</h4>");
    html = html.replace(/^\s*[-*]\s+(.+)$/gm, "<li>$1</li>");
    html = html.replace(/(<li>.*<\/li>\n?)+/g, "<ul>$&</ul>");
    html = html.replace(/\n{2,}/g, "</p><p>");
    html = html.replace(/\n/g, "<br>");
    if (!html.match(/^<(?:p|ul|ol|h|div|pre)/)) {
      html = "<p>" + html + "</p>";
    }
    return html;
  }

  function updateAssistantMessage(el, text, isError) {
    if (!el || !el.bubble) return;
    removeTypingIndicator(el);
    el.bubble.innerHTML = mdToHtml(text);
    if (isError) {
      el.bubble.classList.add("error-bubble");
    }
    scrollToBottom();
  }

  function removeTypingIndicator(el) {
    if (!el || !el.bubble) return;
    const indicator = el.bubble.querySelector(".typing-indicator");
    if (indicator) indicator.remove();
  }

  function scrollToBottom() {
    requestAnimationFrame(function () {
      elements.chatContainer.scrollTop = elements.chatContainer.scrollHeight;
    });
  }
})();