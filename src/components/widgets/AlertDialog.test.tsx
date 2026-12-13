import { getByRole, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ComponentProps, type ReactNode } from 'react';
import AlertDialogWithAllProps from './AlertDialog';

// Each case passes only the props it is about.
const AlertDialog = AlertDialogWithAllProps as (
  props: Partial<ComponentProps<typeof AlertDialogWithAllProps>>,
) => ReactNode;

// An opener that shows the dialog until it is answered.
function Opener() {
  const [show, setShow] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setShow(true)}>
        open
      </button>
      <AlertDialog show={show} onNo={() => setShow(false)} onYes={() => setShow(false)} />
    </>
  );
}

describe('AlertDialog', () => {
  it('is hidden by default', () => {
    render(<AlertDialog />);
    const alertDialog = screen.queryByRole('alertdialog');
    expect(alertDialog).toBeNull();
  });

  it('shows a native dialog modally', () => {
    render(<AlertDialog show />);
    const alertDialog = screen.getByRole('alertdialog');
    expect(alertDialog.tagName).toBe('DIALOG');
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
    expect(alertDialog).toHaveAttribute('open');
  });

  it('shows a message to the user', () => {
    render(<AlertDialog show message="message" />);
    const alertDialog = screen.getByRole('alertdialog');
    expect(alertDialog).toHaveTextContent('message');
  });

  it('is labelled and described', () => {
    render(<AlertDialog show message="message" />);
    const alertDialog = screen.getByRole('alertdialog', { name: 'Confirmation' });
    expect(alertDialog).toHaveAccessibleDescription('message');
  });

  it('focuses the no button by default', () => {
    render(<AlertDialog show />);
    const alertDialog = screen.getByRole('alertdialog');
    const no = getByRole(alertDialog, 'button', { name: 'No' });
    expect(no).toHaveFocus();
  });

  it('has no focus-trap sentinels: tabbing moves between its buttons', async () => {
    const user = userEvent.setup();
    render(<AlertDialog show />);
    const alertDialog = screen.getByRole('alertdialog');
    await user.tab();
    expect(getByRole(alertDialog, 'button', { name: 'Yes' })).toHaveFocus();
    expect(alertDialog.querySelectorAll('[tabindex]')).toHaveLength(0);
  });

  it('calls onNo when the no button is clicked', async () => {
    const onNo = vi.fn();
    const user = userEvent.setup();
    render(<AlertDialog show onNo={onNo} />);
    const alertDialog = screen.getByRole('alertdialog');
    const no = getByRole(alertDialog, 'button', { name: 'No' });
    await user.click(no);
    expect(onNo).toHaveBeenCalled();
  });

  it('calls onNo when escape is pressed', async () => {
    const onNo = vi.fn();
    const user = userEvent.setup();
    render(<AlertDialog show onNo={onNo} />);
    await user.keyboard('{Escape}');
    expect(onNo).toHaveBeenCalledTimes(1);
  });

  it('calls onNo when the browser cancels the dialog', () => {
    const onNo = vi.fn();
    render(<AlertDialog show onNo={onNo} />);
    const cancel = new Event('cancel', { cancelable: true });
    screen.getByRole('alertdialog').dispatchEvent(cancel);
    expect(onNo).toHaveBeenCalledTimes(1);
    expect(cancel.defaultPrevented).toBe(true);
  });

  it('calls onYes when the yes button is clicked', async () => {
    const onYes = vi.fn();
    const user = userEvent.setup();
    render(<AlertDialog show onYes={onYes} />);
    const alertDialog = screen.getByRole('alertdialog');
    const yes = getByRole(alertDialog, 'button', { name: 'Yes' });
    await user.click(yes);
    expect(onYes).toHaveBeenCalled();
  });

  it('closes the dialog and returns focus to the control that opened it', async () => {
    const user = userEvent.setup();
    render(<Opener />);
    const opener = screen.getByRole('button', { name: 'open' });
    await user.click(opener);
    const alertDialog = screen.getByRole('alertdialog');
    await user.click(getByRole(alertDialog, 'button', { name: 'Yes' }));
    expect(HTMLDialogElement.prototype.close).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(opener).toHaveFocus();
  });

  it('returns focus to the opener when escape is pressed', async () => {
    const user = userEvent.setup();
    render(<Opener />);
    const opener = screen.getByRole('button', { name: 'open' });
    await user.click(opener);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(opener).toHaveFocus();
  });
});
