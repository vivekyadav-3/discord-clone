"use client";

import axios from "axios";
import qs from "query-string";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useRef, useState } from "react";
import { UploadCloud, FileIcon, X } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useModal } from "@/hooks/use-modal-store";

const formSchema = z.object({
  fileUrl: z.string().min(1, {
    message: "Attachment is required.",
  }),
});

export const MessageFileModal = () => {
  const { isOpen, onClose, type, data } = useModal();
  const { apiUrl, query } = data;
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const isModalOpen = isOpen && type === "messageFile";

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      fileUrl: "",
    },
  });

  const fileUrl = form.watch("fileUrl");
  const isLoading = form.formState.isSubmitting;

  const handleClose = () => {
    form.reset();
    setError(null);
    onClose();
  };

  const processFile = (file: File) => {
    setError(null);
    if (!file.type.startsWith("image/") && !file.type.includes("pdf")) {
      setError("Please upload an image or PDF file.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError("File must be under 4MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      form.setValue("fileUrl", result, { shouldValidate: true });
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    try {
      const url = qs.stringifyUrl({
        url: apiUrl || "",
        query,
      });

      // The backend accepts the base64 string in fileUrl just fine
      await axios.post(url, {
        content: values.fileUrl,
        fileUrl: values.fileUrl,
      });

      form.reset();
      handleClose();
    } catch (error) {
      console.log(error);
    }
  };

  return (
    <Dialog open={isModalOpen} onOpenChange={handleClose}>
      <DialogContent className="bg-white text-black p-0 overflow-hidden">
        <DialogHeader className="pt-8 px-6 text-center">
          <DialogTitle className="text-2xl font-bold">
            Add an attachment
          </DialogTitle>
          <DialogDescription className="text-zinc-500 mt-2">
            Send a file as a message
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            <div className="space-y-8 px-6">
              <div className="flex items-center justify-center text-center">
                {fileUrl ? (
                  <div className="relative h-40 w-full overflow-hidden rounded-md bg-zinc-100 flex items-center justify-center border border-zinc-200">
                    {fileUrl.startsWith("data:image/") ? (
                      <img 
                        src={fileUrl} 
                        alt="Upload" 
                        className="object-contain w-full h-full"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-y-2 text-indigo-500">
                        <FileIcon className="h-10 w-10" />
                        <span className="text-sm">Document attached</span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => form.setValue("fileUrl", "", { shouldValidate: true })}
                      disabled={isLoading}
                      className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded-full shadow-sm hover:bg-red-600 transition"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div 
                    onClick={() => !isLoading && inputRef.current?.click()}
                    className="flex flex-col items-center justify-center h-40 w-full bg-zinc-50 rounded-lg border-2 border-dashed border-zinc-300 hover:border-discord-brand hover:bg-zinc-100 transition cursor-pointer group"
                  >
                    <UploadCloud className="h-10 w-10 text-zinc-400 group-hover:text-discord-brand mb-2" />
                    <span className="text-sm text-discord-text-muted group-hover:text-zinc-700 font-semibold mb-1">
                      Click to upload a file
                    </span>
                    <span className="text-[10px] text-zinc-400">Max size 4MB</span>
                    {error && (
                      <span className="text-xs text-red-500 mt-2">{error}</span>
                    )}
                  </div>
                )}

                <input
                  ref={inputRef}
                  type="file"
                  accept="image/*, application/pdf"
                  className="hidden"
                  onChange={handleFileChange}
                  disabled={isLoading}
                />
              </div>

              {/* Hidden field for form state */}
              <FormField
                control={form.control}
                name="fileUrl"
                render={({ field }) => (
                  <FormItem className="hidden">
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
            <DialogFooter className="bg-gray-100 px-6 py-4">
              <Button disabled={isLoading} variant="default">
                Send
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
