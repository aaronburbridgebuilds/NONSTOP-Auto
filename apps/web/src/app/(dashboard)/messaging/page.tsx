'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

interface Conversation {
  id: string;
  channel: string;
  contact: { id: string; firstName: string; lastName: string; phone: string; email: string };
  messages: Array<{ id: string; body: string; direction: string; createdAt: string }>;
  lastMessageAt: string;
}

export default function MessagingPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Array<{ id: string; body: string; direction: string; channel: string; createdAt: string }>>([]);
  const [newMessage, setNewMessage] = useState('');

  useEffect(() => {
    api.getConversations().then((data) => setConversations(data as Conversation[])).catch(console.error);
  }, []);

  async function selectConversation(conv: Conversation) {
    setActiveConversation(conv);
    const msgs = await api.getMessages(conv.id) as typeof messages;
    setMessages(msgs.reverse());
  }

  async function sendMessage() {
    if (!activeConversation || !newMessage.trim()) return;
    await api.sendSMS(activeConversation.contact.id, newMessage);
    setNewMessage('');
    // Reload messages
    const msgs = await api.getMessages(activeConversation.id) as typeof messages;
    setMessages(msgs.reverse());
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Messaging</h1>
        <p className="text-gray-500">Unified inbox for all conversations</p>
      </div>

      <div className="flex bg-white rounded-xl shadow-sm border border-gray-200 h-[600px]">
        {/* Conversation list */}
        <div className="w-80 border-r border-gray-200 overflow-y-auto">
          {conversations.map((conv) => (
            <button
              key={conv.id}
              onClick={() => selectConversation(conv)}
              className={`w-full text-left p-4 border-b border-gray-100 hover:bg-gray-50 ${
                activeConversation?.id === conv.id ? 'bg-brand-50' : ''
              }`}
            >
              <p className="font-medium text-gray-900 text-sm">
                {conv.contact.firstName} {conv.contact.lastName}
              </p>
              <p className="text-xs text-gray-500 mt-1 truncate">
                {conv.messages[0]?.body ?? 'No messages'}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs px-1.5 py-0.5 bg-gray-100 rounded">{conv.channel}</span>
                <span className="text-xs text-gray-400">
                  {conv.lastMessageAt ? new Date(conv.lastMessageAt).toLocaleDateString() : ''}
                </span>
              </div>
            </button>
          ))}
          {conversations.length === 0 && (
            <p className="p-4 text-sm text-gray-400 text-center">No conversations yet</p>
          )}
        </div>

        {/* Message thread */}
        <div className="flex-1 flex flex-col">
          {activeConversation ? (
            <>
              <div className="p-4 border-b border-gray-200 bg-gray-50">
                <p className="font-semibold text-gray-900">
                  {activeConversation.contact.firstName} {activeConversation.contact.lastName}
                </p>
                <p className="text-sm text-gray-500">
                  {activeConversation.contact.phone} &middot; {activeConversation.channel}
                </p>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`max-w-[70%] p-3 rounded-lg text-sm ${
                      msg.direction === 'OUTBOUND'
                        ? 'ml-auto bg-brand-600 text-white'
                        : 'bg-gray-100 text-gray-900'
                    }`}
                  >
                    <p>{msg.body}</p>
                    <p className={`text-xs mt-1 ${msg.direction === 'OUTBOUND' ? 'text-brand-200' : 'text-gray-400'}`}>
                      {new Date(msg.createdAt).toLocaleTimeString()}
                    </p>
                  </div>
                ))}
              </div>
              <div className="p-4 border-t border-gray-200 flex gap-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                  placeholder="Type a message..."
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500"
                />
                <button
                  onClick={sendMessage}
                  className="px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700"
                >
                  Send
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-400">
              Select a conversation to view messages
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
