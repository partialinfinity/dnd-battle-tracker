import Title from '../page/Title';
import { LoaderCircle } from 'lucide-react';

export default function Loading() {
  return (
    <div className="main-footer-wrapper">
      <main className="main">
        <div className="battle-toolbar" />
        <Title />
        <div className="loading-spinner" data-testid="loading">
          <LoaderCircle size={64} strokeWidth={1.75} aria-hidden="true" />
        </div>
      </main>
    </div>
  );
}
