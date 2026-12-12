import React, { type ReactNode } from 'react';
import Footer from '../page/footer/Footer';
import Title from '../page/Title';

type Props = { children?: ReactNode };
type State = { hasError: boolean };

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
      return (
        <div className="main-footer-wrapper">
          <main className="main main__error">
            <Title error />
          </main>
          <Footer error />
        </div>
      );
    }

    return children;
  }
}
