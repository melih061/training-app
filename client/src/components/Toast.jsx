export default function Toast({ toast }) {
  return (
    <div className={`toast${toast ? ' show' : ''} ${toast?.type || ''}`}
      role="status" aria-live="polite" aria-atomic="true">
      {toast?.msg || ''}
    </div>
  );
}
