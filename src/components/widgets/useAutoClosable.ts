import { useEffect, useEffectEvent } from 'react';

export default function useAutoClosable({
  closable = true,
  wrapperId,
  onClickToClose,
  onTabToClose,
  onEscapeToClose,
}: {
  closable?: boolean;
  wrapperId: string;
  onClickToClose: (e: MouseEvent) => void;
  onTabToClose: (e: KeyboardEvent) => void;
  onEscapeToClose: (e: KeyboardEvent) => void;
}) {
  // Effect events: the listeners stay subscribed while closable, and always
  // call the latest handlers.
  const clickToClose = useEffectEvent((e: MouseEvent) => onClickToClose(e));
  const tabToClose = useEffectEvent((e: KeyboardEvent) => onTabToClose(e));
  const escapeToClose = useEffectEvent((e: KeyboardEvent) => onEscapeToClose(e));

  useEffect(() => {
    if (closable) {
      const wrapper = document.getElementById(wrapperId);
      const clickToCloseHandler = (e: MouseEvent) => {
        const clickOutsideWrapper = wrapper && !wrapper.contains(e.target as Node);
        if (clickOutsideWrapper) {
          clickToClose(e);
        }
      };
      document.addEventListener('click', clickToCloseHandler);

      return () => document.removeEventListener('click', clickToCloseHandler);
    }
    return undefined;
  }, [closable, wrapperId]);

  useEffect(() => {
    if (closable) {
      const wrapper = document.getElementById(wrapperId);
      const tabToCloseHandler = (e: KeyboardEvent) => {
        if (e.keyCode === 9) {
          const focusOutsideComboBox = wrapper && !wrapper.contains(e.target as Node);
          if (focusOutsideComboBox) {
            tabToClose(e);
          }
        }
      };
      document.addEventListener('keyup', tabToCloseHandler);

      return () => document.removeEventListener('keyup', tabToCloseHandler);
    }
    return undefined;
  }, [closable, wrapperId]);

  useEffect(() => {
    if (closable) {
      // The wrapper is rendered by the component using this hook.
      const wrapper = document.getElementById(wrapperId)!;
      const escapeToCloseHandler = (e: KeyboardEvent) => {
        const target = e.target as HTMLElement | null;
        if (e.keyCode === 27 && !target?.id?.includes('alertdialog')) {
          escapeToClose(e);
        }
      };
      wrapper.addEventListener('keydown', escapeToCloseHandler);

      return () => wrapper.removeEventListener('keydown', escapeToCloseHandler);
    }
    return undefined;
  }, [closable, wrapperId]);
}
