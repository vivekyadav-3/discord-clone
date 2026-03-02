"use client";

import { useEffect } from "react";
import { useModal } from "@/hooks/use-modal-store";

export const InitialModal = () => {
  const { onOpen } = useModal();

  useEffect(() => {
    onOpen("createServer");
  }, [onOpen]);

  return null;
}
