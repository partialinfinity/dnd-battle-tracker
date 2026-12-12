import { useEffect, useEffectEvent } from 'react';

export default function useAutoClosable({
  closable = true,
  wrapperId,
  onClickToClose,
  onTabToClose,
  onEscapeToClose,
}) {
  // Effect events: the listeners stay subscribed while closable, and always
  // call the latest handlers.
  const clickToClose = useEffectEvent((e) => onClickToClose(e));
  const tabToClose = useEffectEvent((e) => onTabToClose(e));
  const escapeToClose = useEffectEvent((e) => onEscapeToClose(e));

  useEffect(() => {
    if (closable) {
      const wrapper = document.getElementById(wrapperId);
      const clickToCloseHandler = (e) => {
        const clickOutsideWrapper = wrapper && !wrapper.contains(e.target);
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
      const tabToCloseHandler = (e) => {
        if (e.keyCode === 9) {
          const focusOutsideComboBox = wrapper && !wrapper.contains(e.target);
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
      const wrapper = document.getElementById(wrapperId);
      const escapeToCloseHandler = (e) => {
        if (e.keyCode === 27 && !e.target?.id?.includes('alertdialog')) {
          escapeToClose(e);
        }
      };
      wrapper.addEventListener('keydown', escapeToCloseHandler);

      return () => wrapper.removeEventListener('keydown', escapeToCloseHandler);
    }
    return undefined;
  }, [closable, wrapperId]);
}
