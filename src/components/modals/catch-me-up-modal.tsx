"use client";

import axios from "axios";
import { useState, useEffect } from "react";
import { Sparkles, Loader2, RefreshCw } from "lucide-react";
import ReactMarkdown from "react-markdown";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useModal } from "@/hooks/use-modal-store";
import { ScrollArea } from "@/components/ui/scroll-area";

export const CatchMeUpModal = () => {
  const { isOpen, onClose, type, data } = useModal();
  const [summary, setSummary] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);

  const isModalOpen = isOpen && type === "catchMeUp";
  const { channel } = data;

  const fetchSummary = async () => {
    if (!channel?.id) return;
    try {
      setIsLoading(true);
      setSummary("");
      const response = await axios.get(`/api/channels/${channel.id}/summarize`);
      setSummary(response.data.summary);
    } catch (error: any) {
      console.error("Failed to generate summary", error);
      const data = error.response?.data;
      const errorMessage = data?.error || data?.message || error.message;
      setSummary(`❌ Failed: ${errorMessage}. Check GEMINI_API_KEY.`);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isModalOpen) {
      fetchSummary();
    }
  }, [isModalOpen, channel?.id]);

  return (
    <Dialog open={isModalOpen} onOpenChange={onClose}>
      <DialogContent className="bg-discord-channel border border-discord-active text-discord-text-normal sm:max-w-lg p-0 overflow-hidden rounded-xl shadow-2xl">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-discord-active/50 bg-gradient-to-r from-indigo-500/10 via-transparent to-transparent">
          <DialogTitle className="text-lg font-bold flex items-center gap-x-2 text-discord-text-header">
            <div className="h-8 w-8 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center flex-shrink-0">
              <Sparkles className="h-4 w-4 text-indigo-400" />
            </div>
            AI Catch Me Up
          </DialogTitle>
          <p className="text-xs text-discord-text-muted mt-1">
            Latest 100 messages in <span className="font-semibold text-indigo-400">#{channel?.name}</span> — summarized by Gemini AI
          </p>
        </DialogHeader>

        {/* Body */}
        <div className="p-6 pt-4">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-y-3">
              <div className="h-12 w-12 rounded-full bg-indigo-500/10 flex items-center justify-center">
                <Loader2 className="h-6 w-6 text-indigo-400 animate-spin" />
              </div>
              <p className="text-sm text-discord-text-muted animate-pulse">
                Reading the conversation history...
              </p>
              <div className="flex gap-x-1.5 mt-1">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-1.5 w-8 bg-discord-active rounded-full shimmer"
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
                ))}
              </div>
            </div>
          ) : (
            <>
              <ScrollArea className="max-h-[380px] pr-2">
                <div className="text-sm leading-relaxed space-y-1 text-discord-text-normal prose-headings:text-discord-text-header prose-strong:text-discord-text-header prose-ul:pl-4 prose-li:marker:text-indigo-400">
                  <ReactMarkdown>{summary}</ReactMarkdown>
                </div>
              </ScrollArea>

              {/* Regenerate button */}
              <div className="flex justify-end mt-4 pt-3 border-t border-discord-active/40">
                <button
                  onClick={fetchSummary}
                  className="flex items-center gap-x-1.5 text-xs text-discord-text-muted hover:text-discord-text-normal transition-colors hover:scale-105 active:scale-95"
                >
                  <RefreshCw className="h-3 w-3" />
                  Regenerate
                </button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
