"use client";

import { useState } from "react";
import axios from "axios";
import { useRouter } from "next/navigation";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useModal } from "@/hooks/use-modal-store";
import { ImageUpload } from "@/components/image-upload";

// Default avatar generated from server name
const generateDefaultAvatar = (name: string) =>
  `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}&backgroundColor=5865f2&textColor=ffffff`;

export const CreateServerModal = () => {
  const { isOpen, onClose, type } = useModal();
  const router = useRouter();

  const [name, setName] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const isModalOpen = isOpen && type === "createServer";

  const onSubmit = async () => {
    if (!name.trim()) return;
    try {
      setIsLoading(true);
      // Use custom image; fall back to a generated avatar from the server name
      const finalImageUrl = imageUrl || generateDefaultAvatar(name);
      await axios.post("/api/servers", { name, imageUrl: finalImageUrl });
      setName("");
      setImageUrl("");
      router.refresh();
      onClose();
    } catch (error) {
      console.log(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setName("");
    setImageUrl("");
    onClose();
  };

  return (
    <Dialog open={isModalOpen} onOpenChange={handleClose}>
      <DialogContent className="bg-discord-channel border border-discord-active text-discord-text-normal p-0 overflow-hidden rounded-xl shadow-2xl sm:max-w-md">
        <DialogHeader className="pt-8 px-6">
          <DialogTitle className="text-2xl text-center font-bold text-discord-text-header">
            Customize your server
          </DialogTitle>
          <DialogDescription className="text-center text-discord-text-muted text-sm leading-relaxed">
            Give your new server a personality with a name and an icon.{" "}
            <br />You can always change it later.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 px-6 pb-6 pt-2">
          {/* Image upload */}
          <div className="flex flex-col items-center justify-center">
            <ImageUpload
              value={imageUrl}
              onChange={setImageUrl}
              disabled={isLoading}
            />
            <p className="text-[11px] text-discord-text-muted mt-2">
              Click or drag & drop · Max 4MB
            </p>
          </div>

          {/* Server name */}
          <div className="space-y-2">
            <label className="uppercase text-xs font-bold text-discord-text-muted tracking-wider">
              Server name
            </label>
            <Input
              disabled={isLoading}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onSubmit()}
              className="bg-discord-active/60 border border-discord-active focus:border-discord-brand text-discord-text-normal placeholder:text-discord-text-muted focus-visible:ring-0 focus-visible:ring-offset-0 transition-colors"
              placeholder="e.g. My Gaming Server"
            />
            {!name.trim() && (
              <p className="text-[11px] text-discord-text-muted">
                A server name is required
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="bg-discord-server/50 px-6 py-4 border-t border-discord-active/30">
          <Button
            disabled={isLoading || !name.trim()}
            onClick={onSubmit}
            className="bg-discord-brand hover:bg-discord-brand/90 text-white font-semibold px-8 transition-all hover:scale-105 active:scale-95 disabled:opacity-50 disabled:scale-100"
          >
            {isLoading ? "Creating..." : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
