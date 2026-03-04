const newChatBtn = document.getElementById('new-chat-btn');
const chatHistoryList = document.getElementById('chat-history-list');
const chatWindow = document.getElementById('chat-window');
const userInput = document.getElementById('user-input');
const sendButton = document.getElementById('send-button');
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const clearChatBtn = document.getElementById('clear-chat-btn');
const body = document.body;

// File upload elements
const plusButton = document.getElementById('plus-button');
const fileUploadInput = document.getElementById('file-upload-input');

// --- Global Variables ---
let currentChatId = null;
let chatHistory = {};

// --- Backend API Base URL ---

const BACKEND_URL = "http://127.0.0.1:5000/api"; 

// --- Helper Functions ---

function getCurrentTime() {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function addMessageToChatWindow(message, sender, timestamp = getCurrentTime(), isHtml = false) {
    const welcomeMessageElement = document.querySelector('.welcome-message');
    if (welcomeMessageElement && chatWindow.children.length === 1 && chatWindow.contains(welcomeMessageElement)) {
        chatWindow.removeChild(welcomeMessageElement);
    }

    const messageDiv = document.createElement('div');
    messageDiv.classList.add('message');
    messageDiv.classList.add(sender === 'user' ? 'user-message' : 'bot-message');

    const contentElement = document.createElement('p');
    if (isHtml) {
        contentElement.innerHTML = message;
    } else {
        contentElement.textContent = message;
    }

    const timestampSpan = document.createElement('span');
    timestampSpan.classList.add('timestamp');
    timestampSpan.textContent = timestamp;

    messageDiv.appendChild(contentElement);
    messageDiv.appendChild(timestampSpan);
    chatWindow.appendChild(messageDiv);

    chatWindow.scrollTop = chatWindow.scrollHeight;
}

async function fetchAndRenderChatHistory() {
    try {
        const response = await fetch(`${BACKEND_URL}/chats`);
        const chats = await response.json();
        
        chatHistoryList.innerHTML = '';
        
        chatHistory = {}; 
        if (chats.length > 0) {
            chats.forEach(chat => {
                chatHistory[chat.id] = chat;
                const chatItem = document.createElement('div');
                chatItem.classList.add('chat-item');
                if (chat.id === currentChatId) {
                    chatItem.classList.add('active');
                }
                chatItem.dataset.chatId = chat.id;

                chatItem.innerHTML = `
                    <span class="icon">&#128490;</span>
                    <div class="chat-item-content">
                        <p class="chat-title">${chat.title}</p>
                        <span class="chat-date">${new Date(chat.created_at).toLocaleDateString()}</span>
                    </div>
                    <div class="chat-item-actions">
                        <button class="dots-btn" aria-label="Chat options">&#8942;</button>
                        <div class="chat-menu">
                            <button class="rename-chat-btn">Rename</button>
                            <button class="delete-chat-btn">Delete</button>
                        </div>
                    </div>
                `;
                chatHistoryList.appendChild(chatItem);
            });

            if (!currentChatId || !chatHistory[currentChatId]) {
                currentChatId = chats[0].id;
                await loadChat(currentChatId);
            } else {
                await loadChat(currentChatId);
            }
        } else {
            console.log("No chats found, creating a new session.");
            await createNewChatSession();
        }

    } catch (error) {
        console.error("Error fetching or rendering chat history:", error);
        addMessageToChatWindow("Backend se chat history fetch karne mein error ho gayi. Server chal raha hai kya? 😔", 'bot');
        showWelcomeCard();
    }
}

async function loadChat(chatId) {
    if (!chatId) {
        console.error("loadChat called with null chatId.");
        showWelcomeCard();
        return;
    }
    currentChatId = chatId;
    chatWindow.innerHTML = '';

    document.querySelectorAll('.chat-item').forEach(item => item.classList.remove('active'));
    const activeChatItem = document.querySelector(`[data-chat-id="${chatId}"]`);
    if (activeChatItem) {
        activeChatItem.classList.add('active');
    }

    try {
        const response = await fetch(`${BACKEND_URL}/chat/${chatId}`);
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || "Failed to fetch chat messages.");
        }
        const messages = await response.json();

        if (messages.length === 0) {
            showWelcomeCard();
        } else {
            messages.forEach(msg => {
                addMessageToChatWindow(msg.content, msg.sender, msg.timestamp);
            });
        }
    } catch (error) {
        console.error("Failed to fetch chat messages:", error);
        addMessageToChatWindow(`Backend se messages load karne mein error ho gayi: ${error.message} 😔`, 'bot');
        showWelcomeCard();
    }

    chatWindow.scrollTop = chatWindow.scrollHeight;
}

function showWelcomeCard() {
    if (!document.querySelector('.welcome-message')) {
        const welcomeCardHTML = `
            <div class="message welcome-message bot-message">
                <div class="welcome-card">
                    <h2>Welcome, Sir! 👋</h2>
                    <p>Main CARON <span class="lite-text">LITE</span> hoon - aapki AI assistant by Parth Mahajan</p>
                </div>
            </div>
        `;
        chatWindow.innerHTML = welcomeCardHTML;
    }
    chatWindow.scrollTop = chatWindow.scrollHeight;
}

async function sendMessageHandler() {
    const messageText = userInput.value.trim();

    if (!currentChatId) {
        addMessageToChatWindow("Pehle ek chat session select karo ya naya banao. 😳", 'bot');
        console.error("Cannot send message: currentChatId is null.");
        return;
    }

    if (messageText !== '') {
        addMessageToChatWindow(messageText, 'user');

        userInput.value = '';
        userInput.style.height = 'auto';

        try {
            const response = await fetch(`${BACKEND_URL}/chat/${currentChatId}/send`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ message: messageText })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || `Backend responded with status ${response.status}`);
            }

            const botResponse = await response.json();
            addMessageToChatWindow(botResponse.content, 'bot', botResponse.timestamp);

        } catch (error) {
            console.error("Error sending message:", error);
            addMessageToChatWindow(`Sorry,There was a problem while sending the message: ${error.message} 😔`, 'bot');
        }
    }
}

async function handleFileUpload(files) {
    if (files.length === 0) return;

    if (!currentChatId) {
        addMessageToChatWindow("Pehle ek chat session select karo ya naya banao. 😳", 'bot');
        fileUploadInput.value = '';
        return;
    }

    let fileNames = Array.from(files).map(file => file.name);
    let message = `<p>Uploaded: <ul>`;
    fileNames.forEach(name => {
        message += `<li>${name}</li>`;
    });
    message += `</ul></p>`;

    addMessageToChatWindow(message, 'user', getCurrentTime(), true);

    try {
        const response = await fetch(`${BACKEND_URL}/chat/${currentChatId}/send`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ message: `User uploaded ${fileNames.length} files: ${fileNames.join(', ')}` })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || `Backend responded with status ${response.status} for file upload.`);
        }

        const botResponse = await response.json();
        addMessageToChatWindow(botResponse.content, 'bot', botResponse.timestamp);

    } catch (error) {
        console.error("Error handling file upload message:", error);
        addMessageToChatWindow(`Sorry, files process karte waqt error ho gayi: ${error.message} 😔`, 'bot');
    }
    
    fileUploadInput.value = '';
}

async function createNewChatSession() {
    try {
        const response = await fetch(`${BACKEND_URL}/chats/new`, {
            method: 'POST'
        });
        const newChat = await response.json();
        
        currentChatId = newChat.id;
        await fetchAndRenderChatHistory();
        addMessageToChatWindow("Nayi chat shuru ho gayi hai, Sir! ✨", 'bot');
        userInput.focus();

    } catch (error) {
        console.error("Failed to create new chat:", error);
        addMessageToChatWindow("Naya chat banane mein error ho gayi. 😔", 'bot');
    }
}

async function clearChatHandler() {
    if (!currentChatId) {
        addMessageToChatWindow("Koi chat selected nahi hai jise clear kar sakoon. 🤷‍♀️", 'bot');
        return;
    }
    if (confirm('Kya aap sure ho ki yeh chat clear karni hai? Saare messages delete ho jayenge!')) {
        try {
            await deleteChatHandler(currentChatId, false);
            addMessageToChatWindow("Chat clear ho gayi hai! Ekdum fresh start! ✨", 'bot');
        } catch (error) {
            console.error("Failed to clear chat by deleting and recreating:", error);
            addMessageToChatWindow("Chat clear karte waqt error ho gayi. 😔", 'bot');
        }
    }
}

async function deleteChatHandler(chatIdToDelete, showConfirm) {
    let proceed = true;
    if (showConfirm) {
        proceed = confirm(`Kya aap sure ho ki "${chatHistory[chatIdToDelete]?.title || "this chat"}" delete karni hai?`);
    }

    if (proceed) {
        try {
            const response = await fetch(`${BACKEND_URL}/chat/${chatIdToDelete}/delete`, {
                method: 'DELETE'
            });
            if (!response.ok) throw new Error(`Backend responded with status ${response.status} for delete.`);

            delete chatHistory[chatIdToDelete]; 
            currentChatId = null;
            await fetchAndRenderChatHistory();

        } catch (error) {
            console.error("Error deleting chat:", error);
            addMessageToChatWindow(`Chat delete karte waqt error ho gayi: ${error.message} 😔`, 'bot');
            throw error;
        }
    }
}

themeToggleBtn.addEventListener('click', () => {
    body.classList.toggle('light-mode');
    themeToggleBtn.querySelector('.icon').innerHTML = body.classList.contains('light-mode') ? '&#127769;' : '&#9728;';
});

chatHistoryList.addEventListener('click', async (event) => {
    const chatItem = event.target.closest('.chat-item');
    if (!chatItem) {
        document.querySelectorAll('.chat-menu').forEach(m => m.style.display = 'none');
        return;
    }

    const chatId = chatItem.dataset.chatId;

    if (event.target.classList.contains('dots-btn')) {
        const menu = chatItem.querySelector('.chat-menu');
        document.querySelectorAll('.chat-menu').forEach(m => {
            if (m !== menu) m.style.display = 'none';
        });
        menu.style.display = menu.style.display === 'flex' ? 'none' : 'flex';
        event.stopPropagation();
    }
    else if (event.target.classList.contains('rename-chat-btn')) {
        const newTitle = prompt('Naya chat title enter karo, Sir:', chatHistory[chatId]?.title || "New Chat");
        if (newTitle !== null && newTitle.trim() !== '') {
            try {
                const response = await fetch(`${BACKEND_URL}/chat/${chatId}/rename`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ title: newTitle.trim() })
                });
                if (!response.ok) throw new Error(`Backend responded with status ${response.status} for rename.`);
                
                chatHistory[chatId].title = newTitle.trim();
                await fetchAndRenderChatHistory();
            } catch (error) {
                console.error("Error renaming chat:", error);
                addMessageToChatWindow(`Chat rename karte waqt error ho gayi: ${error.message} 😔`, 'bot');
            }
        }
        chatItem.querySelector('.chat-menu').style.display = 'none';
    }
    else if (event.target.classList.contains('delete-chat-btn')) {
        await deleteChatHandler(chatId, true);
        chatItem.querySelector('.chat-menu').style.display = 'none';
    }
    else {
        if (chatId !== currentChatId) {
            await loadChat(chatId);
        }
        document.querySelectorAll('.chat-menu').forEach(m => m.style.display = 'none');
    }
});

document.addEventListener('click', (event) => {
    const isInsideChatActions = event.target.closest('.chat-item-actions');
    const isChatMenuButton = event.target.classList.contains('rename-chat-btn') || event.target.classList.contains('delete-chat-btn');

    if (!isInsideChatActions && !isChatMenuButton) {
        document.querySelectorAll('.chat-menu').forEach(m => m.style.display = 'none');
    }
});

userInput.addEventListener('input', () => {
    userInput.style.height = 'auto';
    userInput.style.height = userInput.scrollHeight + 'px';
});

sendButton.addEventListener('click', sendMessageHandler);
newChatBtn.addEventListener('click', createNewChatSession); 
clearChatBtn.addEventListener('click', clearChatHandler);   

userInput.addEventListener('keypress', function (event) {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        sendMessageHandler();
    }
});

plusButton.addEventListener('click', () => {
    fileUploadInput.click();
});

fileUploadInput.addEventListener('change', (event) => {
    handleFileUpload(event.target.files);
});

window.addEventListener('load', async () => {
    await fetchAndRenderChatHistory();
    userInput.focus();
});