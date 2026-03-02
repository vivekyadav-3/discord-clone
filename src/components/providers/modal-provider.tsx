"use client";

import { useEffect, useState } from "react";
import { CreateServerModal } from "@/components/modals/create-server-modal";
import { InviteModal } from "@/components/modals/invite-modal";
import { CreateChannelModal } from "@/components/modals/create-channel-modal";
import { MembersModal } from "@/components/modals/members-modal";
import { CatchMeUpModal } from "@/components/modals/catch-me-up-modal";
import { MessageFileModal } from "@/components/modals/message-file-modal";

export const ModalProvider = () => {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return null;
  }

  return (
    <>
      <CreateServerModal />
      <InviteModal />
      <CreateChannelModal />
      <MembersModal />
      <CatchMeUpModal />
      <MessageFileModal />
    </>
  )
}
