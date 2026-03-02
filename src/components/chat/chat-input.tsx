"use client";

import * as z from "zod";
import axios from "axios";
import qs from "query-string";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, SendHorizonal, Smile } from "lucide-react";
import { useRef } from "react";
import { useTypingIndicator } from "@/hooks/use-typing-indicator";
import { useModal } from "@/hooks/use-modal-store";

import {
  Form,
  FormControl,
  FormField,
  FormItem,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";

interface ChatInputProps {
  apiUrl: string;
  query: Record<string, any>;
  name: string;
  type: "conversation" | "channel";
  channelId?: string;
  profileId?: string;
  profileName?: string;
}

const formSchema = z.object({
  content: z.string().min(1),
});

export const ChatInput = ({ apiUrl, query, name, type, channelId, profileId, profileName }: ChatInputProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const { onOpen } = useModal();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { content: "" },
  });

  const isLoading = form.formState.isSubmitting;
  const content = form.watch("content");

  const { emitTyping, stopTyping } = useTypingIndicator({
    channelId: channelId || "",
    profileId: profileId || "",
    profileName: profileName || "",
  });

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    try {
      const url = qs.stringifyUrl({ url: apiUrl, query });
      await axios.post(url, values);
      form.reset();
      // NOTE: No router.refresh() — the socket event (chat:${chatId}:messages)
      // already pushes the new message into TanStack Query cache via useChatSocket.
      setTimeout(() => inputRef.current?.focus(), 50);
    } catch (error) {
      console.error("[ChatInput] Failed to send message:", error);
    }
  };

  // Submit on Enter (not Shift+Enter)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      stopTyping();
      form.handleSubmit(onSubmit)();
    } else {
      emitTyping();
    }
  };

  return (
    <div className="px-4 pb-6 pt-2 bg-transparent">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <FormField
            control={form.control}
            name="content"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <div className="relative flex items-center group">
                    {/* Attachment button */}
                    <button
                      type="button"
                      onClick={() => onOpen("messageFile", { apiUrl, query })}
                      className="absolute left-3 h-7 w-7 bg-discord-text-muted/30 hover:bg-discord-brand transition-all rounded-full flex items-center justify-center hover:scale-110 active:scale-95"
                    >
                      <Plus className="h-4 w-4 text-discord-text-muted hover:text-white transition-colors" />
                    </button>

                    <input
                      ref={(el) => {
                        inputRef.current = el;
                        field.ref(el);
                      }}
                      disabled={isLoading}
                      name={field.name}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      placeholder={`Message ${type === "conversation" ? name : "#" + name}`}
                      className="w-full px-12 py-3.5 bg-discord-active/70 hover:bg-discord-active text-discord-text-normal placeholder:text-discord-text-muted rounded-lg border-0 outline-none focus:ring-0 text-sm transition-colors duration-150 disable:cursor-not-allowed disabled:opacity-50"
                      onKeyDown={handleKeyDown}
                    />

                    {/* Emoji + Send right group */}
                    <div className="absolute right-3 flex items-center gap-x-1.5">
                      <button
                        type="button"
                        className="h-7 w-7 flex items-center justify-center opacity-60 hover:opacity-100 transition-opacity hover:scale-110"
                      >
                        <Smile className="h-5 w-5 text-discord-text-muted" />
                      </button>
                      {content?.length > 0 && (
                        <button
                          type="submit"
                          disabled={isLoading}
                          className="h-7 w-7 bg-discord-brand hover:bg-discord-brand/90 rounded flex items-center justify-center transition-all hover:scale-110 active:scale-95 disabled:opacity-50"
                        >
                          <SendHorizonal className="h-4 w-4 text-white" />
                        </button>
                      )}
                    </div>
                  </div>
                </FormControl>
              </FormItem>
            )}
          />
        </form>
      </Form>
    </div>
  );
};
