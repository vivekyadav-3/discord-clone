"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { format } from "date-fns";
import { Member, Message, Profile } from "@prisma/client";
import { Loader2, ServerCrash, ChevronDown, Hash, Trash2, Pin, Edit2, FileIcon } from "lucide-react";
import Image from "next/image";
import axios from "axios";
import qs from "query-string";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useChatQuery } from "@/hooks/use-chat-query";
import { useChatSocket } from "@/hooks/use-chat-socket";
import { useChatSearchStore } from "@/hooks/use-chat-search-store";
import { useTypingIndicator } from "@/hooks/use-typing-indicator";
import { useSocket } from "@/components/providers/socket-provider";
import { cn } from "@/lib/utils";
import { TypingIndicator } from "./typing-indicator";
import { MessageReactions } from "./message-reactions";

const DATE_FORMAT = "d MMM yyyy, HH:mm";

type MessageWithMemberWithProfile = Message & {
  pinned?: boolean; // prisma schema generated type might not be synced yet
  member: Member & {
    profile: Profile;
  };
};

interface ChatMessagesProps {
  name: string;
  member: Member & { profile: Profile };
  chatId: string;
  apiUrl: string;
  socketUrl: string;
  socketQuery: Record<string, string>;
  paramKey: "channelId" | "conversationId";
  paramValue: string;
  type: "channel" | "conversation";
}

export const ChatMessages = ({
  name,
  member,
  chatId,
  apiUrl,
  socketUrl,
  socketQuery,
  paramKey,
  paramValue,
  type,
}: ChatMessagesProps) => {
  const queryKey = `chat:${chatId}`;
  const addKey = `chat:${chatId}:messages`;
  const updateKey = `chat:${chatId}:messages:update`;
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const { socket } = useSocket();

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, status } = useChatQuery({
    queryKey,
    apiUrl,
    paramKey,
    paramValue,
  });

  useChatSocket({ queryKey, addKey, updateKey });

  // Typing indicator – uses member profile for identity
  const { typingUsers } = useTypingIndicator({
    channelId: paramValue,
    profileId: member.profileId,
    profileName: member.profile.name,
  });

  // Join the socket room for this channel so we get typing + reaction events
  useEffect(() => {
    if (!socket || !paramValue) return;
    socket.emit("channel:join", paramValue);
    return () => {
      socket.emit("channel:leave", paramValue);
    };
  }, [socket, paramValue]);

  // PERFORMANCE: Memoize the reversed messages  
  const rawMessages = useMemo(() => {
    const allMessages = data?.pages?.flatMap((page) => page.items) ?? [];
    return [...allMessages].reverse();
  }, [data?.pages]);

  // Search filter — filters the already-reversed message list client-side
  const { query: searchQuery } = useChatSearchStore();
  const reversedMessages = useMemo(() => {
    if (!searchQuery.trim()) return rawMessages;
    const q = searchQuery.toLowerCase();
    return rawMessages.filter(
      (msg) =>
        !msg.deleted &&
        msg.content.toLowerCase().includes(q)
    );
  }, [rawMessages, searchQuery]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (isNearBottom) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [data]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const isAtBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    setShowScrollButton(!isAtBottom);
  };

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  if (status === "pending") {
    return (
      <div className="flex flex-col flex-1 px-4 overflow-y-auto discord-scrollbar">
        <div className="flex-1" />
        
        {/* Fake Channel Welcome Header */}
        <div className="flex flex-col items-start px-2 pt-6 mb-2 border-b border-discord-active/30">
          <div className="h-16 w-16 bg-zinc-700/40 rounded-full animate-pulse mb-3 mix-blend-screen" />
          <div className="h-8 w-60 bg-zinc-700/40 rounded animate-pulse mb-2 mix-blend-screen" />
          <div className="h-4 w-72 bg-zinc-700/20 rounded animate-pulse mb-4 mix-blend-screen" />
        </div>

        {/* Fake Message Blobs */}
        <div className="flex flex-col gap-y-6 px-2 mt-4 pb-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-start gap-x-3 mt-2">
              <div className="h-10 w-10 flex-shrink-0 bg-zinc-700/40 rounded-full animate-pulse mt-0.5 mix-blend-screen" />
              <div className="flex flex-col min-w-0 flex-1">
                <div className="flex items-center gap-x-2 mb-1.5">
                  <div className="h-4 w-28 bg-zinc-700/40 rounded animate-pulse mix-blend-screen" />
                  <div className="h-3 w-16 bg-zinc-700/20 rounded animate-pulse mix-blend-screen" />
                </div>
                <div className={cn(
                  "h-4 bg-zinc-700/20 rounded animate-pulse mix-blend-screen",
                  i % 3 === 0 ? "w-[85%]" : i % 2 === 0 ? "w-[60%]" : "w-[40%]"
                )} />
                {i % 2 !== 0 && (
                  <div className="h-4 bg-zinc-700/20 rounded animate-pulse mt-1.5 w-[75%] mix-blend-screen" />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex flex-col flex-1 justify-center items-center gap-y-3">
        <ServerCrash className="h-8 w-8 text-discord-danger" />
        <p className="text-sm text-discord-text-muted">Something went wrong. Please try again.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden relative">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 flex flex-col overflow-y-auto discord-scrollbar px-4"
      >
        {/* Load more button */}
        {hasNextPage && (
          <div className="flex justify-center py-3">
            {isFetchingNextPage ? (
              <Loader2 className="h-5 w-5 text-zinc-500 animate-spin" />
            ) : (
              <button
                onClick={() => fetchNextPage()}
                className="text-xs text-discord-text-muted hover:text-discord-text-normal bg-discord-hover px-3 py-1 rounded-full transition-all hover:scale-105 active:scale-95"
              >
                Load previous messages
              </button>
            )}
          </div>
        )}

        {/* Search Banner */}
        {searchQuery.trim() && (
          <div className="flex items-center justify-between px-3 py-2 mt-4 mx-4 bg-yellow-500/10 border border-yellow-500/20 rounded-md text-yellow-500 text-xs font-medium">
            <span>
              Searching for &ldquo;{searchQuery}&rdquo;: {reversedMessages.length} result{reversedMessages.length !== 1 && "s"}
            </span>
          </div>
        )}

        {/* Channel welcome header */}
        {!hasNextPage && !searchQuery.trim() && (
          <div className="flex flex-col items-start px-2 pt-6 pb-4 mb-2 border-b border-discord-active/30">
            <div className="h-16 w-16 rounded-full bg-discord-active flex items-center justify-center mb-3 ring-2 ring-discord-brand/30">
              <Hash className="h-8 w-8 text-discord-text-normal" />
            </div>
            <p className="text-2xl font-bold text-discord-text-header">
              Welcome to #{name}!
            </p>
            <p className="text-sm text-discord-text-muted mt-1">
              This is the beginning of the <span className="font-semibold text-discord-text-normal">#{name}</span> channel.
            </p>
          </div>
        )}

        <div className="flex flex-col mt-auto pt-2 pb-2">
          {reversedMessages.length === 0 && (
            <p className="text-center text-xs text-discord-text-muted py-8">
              {searchQuery.trim() 
                ? `No results found for "${searchQuery}"`
                : "No messages yet. Be the first to say something!"}
            </p>
          )}
          {reversedMessages.map((message: MessageWithMemberWithProfile, index) => {
            const prevMessage = index > 0 ? reversedMessages[index - 1] : null;
            const isGrouped =
              prevMessage &&
              prevMessage.member.profileId === message.member.profileId &&
              new Date(message.createdAt).getTime() - new Date(prevMessage.createdAt).getTime() < 5 * 60 * 1000;

            // Delete permission:
            // - You can always delete your own messages
            // - ADMIN and MODERATOR can delete anyone's messages
            const isOwner      = message.member.profileId === member.profileId;
            const isPrivileged = member.role === "ADMIN" || member.role === "MODERATOR";
            const canDelete    = !message.deleted && (isOwner || isPrivileged);

            const handleDelete = async () => {
              try {
                const url = qs.stringifyUrl({
                  url: `/api/socket/messages/${message.id}`,
                  query: { serverId: socketQuery.serverId, channelId: paramValue },
                });
                await axios.delete(url);
                // No need to manually update cache — the socket broadcast
                // triggers useChatSocket which updates TanStack Query for everyone
              } catch (error) {
                console.error("[DELETE_MESSAGE]", error);
              }
            };

            const handleEditSubmit = async () => {
              try {
                const url = qs.stringifyUrl({
                  url: `/api/socket/messages/${message.id}`,
                  query: { serverId: socketQuery.serverId, channelId: paramValue },
                });
                await axios.patch(url, { content: editContent });
                setEditingId(null);
              } catch (error) {
                console.error("[EDIT_MESSAGE]", error);
              }
            };

            const handlePin = async () => {
              try {
                const url = qs.stringifyUrl({
                  url: `/api/socket/messages/${message.id}`,
                  query: { serverId: socketQuery.serverId, channelId: paramValue },
                });
                await axios.patch(url, { pinned: !message.pinned });
              } catch (error) {
                console.error("[PIN_MESSAGE]", error);
              }
            };

            return (
              <div
                key={message.id}
                className={cn(
                  "group relative flex flex-col px-4 py-0.5 rounded-md hover:bg-discord-hover/50 transition-colors duration-100 message-animate",
                  !isGrouped && "mt-4",
                  message.pinned && "bg-amber-500/5 hover:bg-amber-500/10 border-l-2 border-amber-500/50"
                )}
              >
                <div className="flex items-start gap-x-3">
                  {/* Avatar — only shown for first message in a group */}
                  {!isGrouped ? (
                    <Avatar className="h-10 w-10 flex-shrink-0 mt-0.5 cursor-pointer hover:opacity-80 transition-opacity ring-0 hover:ring-2 ring-discord-brand rounded-full">
                      <AvatarImage src={message.member.profile.imageUrl} />
                      <AvatarFallback className="bg-discord-active text-discord-text-normal text-sm font-bold">
                        {message.member.profile.name[0].toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  ) : (
                    <div className="w-10 flex-shrink-0" />
                  )}

                  <div className="flex flex-col min-w-0 flex-1">
                    {/* Name + timestamp — only shown on first message */}
                    {!isGrouped && (
                      <div className="flex items-baseline gap-x-2 mb-0.5">
                        <span className="font-semibold text-sm text-discord-text-header hover:underline cursor-pointer">
                          {message.member.profile.name}
                        </span>
                        <span className="text-[10px] text-discord-text-muted">
                          {format(new Date(message.createdAt), DATE_FORMAT)}
                        </span>
                        {message.pinned && (
                          <div className="flex items-center gap-x-1 text-amber-500 text-[10px] uppercase font-semibold">
                            <Pin className="h-3 w-3 fill-amber-500/50" /> Pinned
                          </div>
                        )}
                      </div>
                    )}

                    {message.deleted ? (
                      <p className="text-xs italic text-discord-text-muted bg-discord-active/30 px-2 py-0.5 rounded w-fit">
                        Message deleted
                      </p>
                    ) : editingId === message.id ? (
                      <div className="flex flex-col gap-y-1 mt-1 w-full max-w-xl">
                        <div className="relative w-full">
                          <input
                            autoFocus
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") setEditingId(null);
                              if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                handleEditSubmit();
                              }
                            }}
                            className="w-full bg-zinc-700/50 border-none focus-visible:ring-0 text-discord-text-normal text-sm px-3 py-2 rounded-md outline-none"
                          />
                        </div>
                        <span className="text-[10px] mt-1 text-discord-text-muted">
                          escape to <span className="text-indigo-400 hover:underline cursor-pointer" onClick={() => setEditingId(null)}>cancel</span> • enter to <span className="text-indigo-400 hover:underline cursor-pointer" onClick={handleEditSubmit}>save</span>
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-y-2">
                        {message.fileUrl && (
                          <a 
                            href={message.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="relative aspect-auto mt-2 overflow-hidden border border-zinc-700/50 flex items-center bg-discord-active rounded-md max-w-[300px]"
                          >
                            {message.fileUrl.match(/\.(jpeg|jpg|gif|png)$/i) || message.fileUrl.startsWith("http") ? (
                               <img 
                                src={message.fileUrl} 
                                alt="Attachment" 
                                className="object-cover w-full h-full max-h-[300px]" 
                              />
                            ) : (
                              <div className="flex items-center gap-x-2 p-3 w-full">
                                <FileIcon className="h-10 w-10 text-indigo-400" />
                                <span className="text-sm text-discord-text-normal break-all">Attachment</span>
                              </div>
                            )}
                          </a>
                        )}
                        <p className="text-sm text-discord-text-normal leading-relaxed break-words whitespace-pre-wrap">
                          {message.content}
                          {message.updatedAt !== message.createdAt && (
                            <span className="text-[10px] text-discord-text-muted ml-2">(edited)</span>
                          )}
                        </p>
                      </div>
                    )}

                    {/* Emoji Reactions */}
                    {!message.deleted && (
                      <MessageReactions
                        messageId={message.id}
                        channelId={paramValue}
                        currentProfileId={member.profileId}
                      />
                    )}
                  </div>
                </div>

                <div className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-x-1">
                  {/* Pin button */}
                  {!message.deleted && (
                    <button
                      onClick={handlePin}
                      title={message.pinned ? "Unpin message" : "Pin message"}
                      className="h-7 w-7 flex items-center justify-center rounded bg-discord-channel hover:bg-discord-hover border border-transparent hover:border-discord-active transition-all group/pin"
                    >
                      <Pin className={cn(
                        "h-3.5 w-3.5 transition-colors",
                        message.pinned ? "text-amber-500" : "text-discord-text-muted group-hover/pin:text-discord-text-normal"
                      )} />
                    </button>
                  )}
                  
                  {/* Edit button (owner only) */}
                  {!message.deleted && isOwner && (
                    <button
                      onClick={() => {
                        setEditingId(message.id);
                        setEditContent(message.content);
                      }}
                      title="Edit message"
                      className="h-7 w-7 flex items-center justify-center rounded bg-discord-channel hover:bg-discord-hover border border-transparent hover:border-discord-active transition-all group/edit"
                    >
                      <Edit2 className="h-3.5 w-3.5 text-discord-text-muted group-hover/edit:text-discord-text-normal transition-colors" />
                    </button>
                  )}
                  
                  {/* delete button */}
                  {canDelete && (
                    <button
                      onClick={handleDelete}
                      title="Delete message"
                      className="h-7 w-7 flex items-center justify-center rounded bg-discord-channel hover:bg-discord-danger/20 border border-transparent hover:border-discord-danger/40 transition-all group/del"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-discord-text-muted group-hover/del:text-discord-danger transition-colors" />
                    </button>
                  )}
                </div>

                {/* Hover timestamp for grouped messages */}
                {isGrouped && (
                  <span className="absolute left-5 top-1/2 -translate-y-1/2 text-[9px] text-discord-text-muted opacity-0 group-hover:opacity-100 transition-opacity select-none">
                    {format(new Date(message.createdAt), "HH:mm")}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <div ref={bottomRef} />
      </div>

      {/* Typing Indicator — fixed above chat input */}
      <TypingIndicator typingUsers={typingUsers} />

      {/* Jump to bottom button */}
      {showScrollButton && (
        <button
          onClick={scrollToBottom}
          className="absolute bottom-20 right-4 bg-discord-brand hover:bg-discord-brand/90 text-white rounded-full p-2 shadow-lg transition-all hover:scale-105 active:scale-95 badge-pop z-10"
        >
          <ChevronDown className="h-5 w-5" />
        </button>
      )}
    </div>
  );
};
