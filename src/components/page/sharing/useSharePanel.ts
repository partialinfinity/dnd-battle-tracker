import { useState } from 'react';

export type SharePanel = {
  open: boolean;
  /** Sharing has just started: the popover says so, and shows the link. */
  justStarted: boolean;
  onOpen: () => void;
  onClose: () => void;
  onStarted: () => void;
};

/**
 * The Share popover: opened by the Dungeon Master, or by itself once sharing
 * starts. Either way it closes on the next turn, when `turnKey` changes.
 */
export default function useSharePanel(turnKey: string): SharePanel {
  const [open, setOpen] = useState(false);
  const [justStarted, setJustStarted] = useState(false);
  const [panelTurn, setPanelTurn] = useState(turnKey);

  const onClose = () => {
    setOpen(false);
    setJustStarted(false);
  };
  if (panelTurn !== turnKey) {
    setPanelTurn(turnKey);
    onClose();
  }

  return {
    open,
    justStarted,
    onOpen: () => setOpen(true),
    onClose,
    onStarted: () => setJustStarted(true),
  };
}
