/** A coloured message box. kind: "error" | "success" | "info". */
export default function Alert({ kind = 'info', title, children }) {
  return (
    <div className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      {title && <strong className="alert-title">{title}</strong>}
      {children}
    </div>
  );
}
