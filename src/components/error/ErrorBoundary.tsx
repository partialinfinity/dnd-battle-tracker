import React, { type ReactNode } from 'react';
import Footer from '../page/footer/Footer';
import Title from '../page/Title';
import { downloadAutoSave, setAsideAutoSave } from '../../state/SaveManager';

type Props = { children?: ReactNode };
type State = { hasError: boolean };

/**
 * The page shown when the app crashes. A crash may come from a bug and not
 * from the Battle, so it offers a way out without clearing site data: keep the
 * autosave as a file, or set it aside and start again (ADR 0009).
 */
export default class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    const { hasError } = this.state;
    const { children } = this.props;
    if (hasError) {
      const startNewBattle = () => {
        setAsideAutoSave();
        window.location.reload();
      };
      return (
        <div className="main-footer-wrapper">
          <main className="main main__error">
            <Title error />
            <div className="error-page--actions">
              <button type="button" onClick={downloadAutoSave}>
                Download the autosave
              </button>
              <button type="button" onClick={startNewBattle}>
                Start a new battle
              </button>
            </div>
          </main>
          <Footer error />
        </div>
      );
    }

    return children;
  }
}
