"use client";

import R, { useState, useEffect } from "react";
import { ConversationWithProject, getConversationContent, searchProjectFiles } from "./actions";
import { SearchIcon, XIcon } from 'lucide-react'

function ConversationMessages({ parts }: { parts: any[] }) {
  const messages: R.ReactNode[] = parts.map((part, i) => {
    const content = part.message?.content
    if(content === undefined) {
      if(part.type === 'progress' || part.type === 'file-history-snapshot') {
        return undefined
      }
      if(part.type === 'system' && part.subtype === 'turn_duration') {
        return undefined
      }
      /*
      if(typeof msg === 'object') {
        if('type' in msg) {
        }

        return <Collapsed key={i} name='tool result'>
          {JSON.stringify(msg) ?? 'undefined'}
        </Collapsed>
      }
      */
      return <Collapsed key={i} name='unknown'>{JSON.stringify(part)}</Collapsed>
    }

    const contents: (string | object)[] = Array.isArray(content) ? content : typeof content === 'string' ? [content] : [JSON.stringify(content) ?? '']
    const nodes: R.ReactNode[] = contents.map((subPart, j) => {
      const role = part.message?.role;

      let text: string | undefined
      let name: string | undefined
      if (typeof subPart === "string") {
        text = subPart
      }
      else if(typeof subPart === 'object' && subPart !== null) {
        if('type' in subPart) {
          if (subPart.type === "text") {
            text = (subPart as any).text  || ''
          }
          else if (subPart.type === "thinking") {
            return <Message key={j} role={role} name='(thinking)' open={false}>
              {(subPart as any).thinking  || ''}
            </Message>
          }
          if(subPart.type === 'tool_use') {
            const it = subPart as any
            if(it.name === 'Read') {
              return <Collapsed key={i} name={'Read ' + it.input.file_path}>
                {JSON.stringify(subPart) ?? 'undefined'}
              </Collapsed>
            }
            else if(it.name === 'Write') {
              return <Collapsed key={i} name={'Write ' + it.input.file_path}>
                {JSON.stringify(subPart) ?? 'undefined'}
              </Collapsed>
            }
            else if(it.name === 'Bash') {
              return <Collapsed key={i} name={'Bash - ' + it.input.description}>
                {JSON.stringify(subPart) ?? 'undefined'}
              </Collapsed>
            }
            else if(it.name === 'Edit') {
              return <Collapsed key={i} name={'Edit ' + it.input.file_path}>
                <div className='flex flex-col'>
                  <div>Old</div>
                  <div className='whitespace-pre-line'>
                    {it.input.old_string}
                  </div>
                </div>
                <div className='flex flex-col mt-4'>
                  <div>New</div>
                  <div className='whitespace-pre-line'>
                    {it.input.new_string}
                  </div>
                </div>
              </Collapsed>
            }

            return <Collapsed key={i} name='tool use'>
              {JSON.stringify(subPart) ?? 'undefined'}
            </Collapsed>
          }
          else if(subPart.type === 'tool_result') {
            const it = (subPart as any)

            return <Collapsed key={i} name='tool result'>
              <div className='flex flex-col'>
                <div>{it.tool_use_id}</div>
                <div className="whitespace-pre-wrap break-words">
                  {it.content}
                </div>
              </div>
            </Collapsed>
          }
        }
      }

      if(text === undefined) {
        text = JSON.stringify(subPart as any) ?? 'undefined'
      }

      return <Message key={j} role={role} name={name} open>
          {text}
      </Message>
    })

    return <R.Fragment key={i}>{nodes}</R.Fragment>
  })

  return (
    <div className="space-y-4">
      {messages}
    </div>
  );
}

function Collapsed({ className, name, children }: R.PropsWithChildren<{ name: string, className?: string }>) {
  return <details className={className}>
    <summary>{name}</summary>
    {children}
  </details>
}

function Message({ children, name, role, open }: R.PropsWithChildren<{ name?: string, role: ('user' | 'assistant' | 'system') & {}, open?: boolean }>) {
  if(role === 'user') {
    return <div className="flex justify-end">
      <details className="bg-blue-100 rounded-lg p-4 max-w-3xl" open={open}>
        <summary className="text-sm font-semibold text-blue-900 mb-1">User {name}</summary>
        <div className="whitespace-pre-wrap break-words">
          {children}
        </div>
      </details>
    </div>
  }
  else if(role === 'assistant') {
    return <div className="flex justify-start">
      <details className="bg-gray-100 rounded-lg p-4 max-w-3xl" open={open}>
        <summary className="text-sm font-semibold text-gray-900 mb-1">Assistant {name}</summary>
        <div className="whitespace-pre-wrap break-words">{children}</div>
      </details>
    </div>
  }
  else {
    return <div className="flex justify-center">
      <details className="bg-gray-50 rounded px-4 py-2 text-sm text-gray-600 font-mono" open={open}>
        {children}
      </details>
    </div>
  }
}

export function ConversationViewer({
  conversations,
}: {
  conversations: ConversationWithProject[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(
    conversations[0]?.sessionId || null
  );
  const [content, setContent] = useState<object[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<string[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const selectedConversation = conversations.find(
    (c) => c.sessionId === selectedId
  );

  const hasActiveSearch = isSearching && searchQuery.trim().length > 0;
  const filteredConversations = hasActiveSearch && searchResults.length > 0
    ? conversations.filter(c => searchResults.includes(c.fullPath))
    : conversations;

  useEffect(() => {
    if (!selectedConversation) return;

    setLoading(true);
    getConversationContent(selectedConversation.fullPath).then((data) => {
      setContent(data);
      setLoading(false);
    });
  }, [selectedConversation]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    searchProjectFiles(searchQuery).then((results) => {
      setSearchResults(results);
    });
  }, [searchQuery]);

  const closeSearch = () => {
    setSearchQuery("");
    setIsSearching(false);
  };

  return (
    <>
      {/* Sidebar */}
      <div className="w-80 border-r border-gray-200 bg-gray-50 flex flex-col">
        <div className="p-4 border-b border-gray-200 bg-white relative">
          {!isSearching ? (
            <>
              <h1 className="text-xl font-semibold">Conversations</h1>
              <p className="text-sm text-gray-500">{conversations.length} total</p>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex-1 relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search conversations..."
                  className="w-full pl-3 pr-8 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  autoFocus
                />
                <button
                  onClick={closeSearch}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
              {hasActiveSearch && (
                <p className="text-sm text-gray-500">
                  {filteredConversations.length} {filteredConversations.length === 1 ? 'result' : 'results'}
                </p>
              )}
            </div>
          )}
          {!isSearching && (
            <button
              onClick={() => setIsSearching(true)}
              className="absolute right-4 top-4 p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md"
            >
              <SearchIcon className="w-5 h-5" />
            </button>
          )}
        </div>
        <div className="divide-y divide-gray-200 overflow-y-auto flex-1">
          {filteredConversations.map((conv) => (
            <button
              key={conv.sessionId}
              onClick={() => setSelectedId(conv.sessionId)}
              className={`w-full text-left p-4 hover:bg-gray-100 transition-colors ${
                selectedId === conv.sessionId ? "bg-blue-50 border-l-4 border-l-blue-500" : ""
              }`}
            >
              <div className="font-medium text-sm mb-1 line-clamp-2">
                {conv.summary || conv.sessionId}
              </div>
              <div className="text-xs text-gray-500 line-clamp-1 mb-1">
                {conv.firstPrompt || "No preview available"}
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-400">
                {conv.messageCount !== undefined && (
                  <>
                    <span>{conv.messageCount} messages</span>
                    <span>•</span>
                  </>
                )}
                <span>
                  {conv.modified
                    ? new Date(conv.modified).toLocaleString()
                    : new Date(conv.fileMtime).toLocaleString()}
                </span>
              </div>
              <div className="text-xs text-gray-400 mt-1">
                {conv.projectDir}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto bg-white">
        {selectedConversation ? (
          <div className="p-6">
            <div className="mb-6">
              <h2 className="text-2xl font-bold mb-2">
                {selectedConversation.summary || selectedConversation.sessionId}
              </h2>
              <div className="text-sm text-gray-600 space-y-1">
                {selectedConversation.firstPrompt && (
                  <p>
                    <strong>First prompt:</strong> {selectedConversation.firstPrompt}
                  </p>
                )}
                {selectedConversation.projectPath && (
                  <p>
                    <strong>Project:</strong> {selectedConversation.projectPath}
                  </p>
                )}
                {selectedConversation.created && (
                  <p>
                    <strong>Created:</strong>{" "}
                    {new Date(selectedConversation.created).toLocaleString()}
                  </p>
                )}
                <p>
                  <strong>Modified:</strong>{" "}
                  {selectedConversation.modified
                    ? new Date(selectedConversation.modified).toLocaleString()
                    : new Date(selectedConversation.fileMtime).toLocaleString()}
                </p>
                {(() => {
                  if(!selectedConversation) return

                  const params = new URLSearchParams({ path: selectedConversation.fullPath })

                  return <p>
                    <strong>File path:</strong>{" "}
                    <a target='_blank' href={'/file?' + params.toString()}>{selectedConversation.fullPath}</a>
                  </p>

                })()}
              </div>
            </div>

            {loading ? (
              <div className="text-gray-500">Loading conversation...</div>
            ) : (
              <ConversationMessages parts={content} />
            )}
          </div>
        ) : (
          <div className="p-6 text-gray-500">No conversation selected</div>
        )}
      </div>
    </>
  );
}
