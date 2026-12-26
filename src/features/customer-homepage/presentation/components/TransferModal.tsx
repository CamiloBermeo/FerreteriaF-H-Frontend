import { Copy, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useModal } from '../../../shared/presentation/useModal';
import { readProof, type PaymentProof } from '../../application/checkout';
import { storeConfig } from '../../data/storeConfig';
import { formatPriceCop } from '../../domain/catalog';

interface TransferModalProps {
  totalCop: number;
  pending: boolean;
  error: string;
  blocked: boolean;
  onClose: () => void;
  onSubmit: (proof: PaymentProof) => void;
}

export function TransferModal({ totalCop, pending, error, blocked, onClose, onSubmit }: TransferModalProps) {
  const { account } = storeConfig;
  const ref = useRef<HTMLDivElement>(null);
  const [proof, setProof] = useState<PaymentProof | null>(null);
  const [fileName, setFileName] = useState('');
  const [fileError, setFileError] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const selection = useRef(0);
  // No se cierra mientras se envía: evita que el cliente crea que canceló un pedido en curso.
  useModal(ref, true, () => { if (!pending) onClose(); });

  useEffect(() => {
    if (!copyStatus) return;
    const timer = window.setTimeout(() => setCopyStatus(''), 2500);
    return () => window.clearTimeout(timer);
  }, [copyStatus]);

  async function selectFile(file: File | undefined) {
    const current = ++selection.current;
    setProof(null);
    setFileError('');
    setFileName(file?.name ?? '');
    if (!file) return;
    try {
      const value = await readProof(file);
      if (current === selection.current) setProof(value);
    } catch (problem) {
      if (current === selection.current) setFileError(problem instanceof Error ? problem.message : 'No fue posible leer el archivo.');
    }
  }

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(account.accountNumber);
      setCopyStatus('Número copiado.');
    } catch {
      setCopyStatus('No se pudo copiar. Selecciona el número y cópialo manualmente.');
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (proof) onSubmit(proof);
    else if (!fileError) setFileError('Adjunta la foto de la transferencia.');
  }

  return (
    <div className="transfer-layer">
      <button aria-label="Cerrar sin enviar" className="transfer-overlay" disabled={pending} onClick={onClose} tabIndex={-1} type="button" />
      <div aria-labelledby="transfer-title" aria-modal="true" className="transfer-modal" ref={ref} role="dialog">
        <header>
          <div>
            <p className="eyebrow">PAGO POR TRANSFERENCIA</p>
            <h2 id="transfer-title">Transfiere y sube la foto</h2>
          </div>
          <button aria-label="Cerrar" className="transfer-close" disabled={pending} onClick={onClose} type="button"><X aria-hidden="true" size={18} /></button>
        </header>
        <form noValidate onSubmit={submit}>
          {account.isDemo && <p className="transfer-demo">Cuenta de demostración: no transfieras dinero.</p>}
          <p className="transfer-total"><span>Total a pagar</span><strong>{formatPriceCop(totalCop)}</strong></p>
          <div className="transfer-account">
            <img
              alt={account.isDemo ? 'Marcador de demostración en el lugar del código QR; no se puede escanear' : `Código QR de la cuenta ${account.accountNumber}`}
              height="160"
              src={account.qrImageSrc}
              width="160"
            />
            <dl>
              <div><dt>Banco</dt><dd>{account.bank}</dd></div>
              <div><dt>Tipo</dt><dd>{account.accountType}</dd></div>
              <div><dt>Titular</dt><dd>{account.holder}</dd></div>
              <div><dt>Número de cuenta</dt><dd className="transfer-number">{account.accountNumber}</dd></div>
            </dl>
          </div>
          <button className="transfer-copy" data-autofocus onClick={copyNumber} type="button"><Copy aria-hidden="true" size={15} /> Copiar número de cuenta</button>
          <p className="transfer-copy-status" role="status">{copyStatus}</p>
          <label className="transfer-file">
            Foto de la transferencia (JPG, PNG o WEBP, máximo 3 MB)
            <input accept="image/jpeg,image/png,image/webp" aria-invalid={fileError ? true : undefined} disabled={pending} name="paymentProof" onChange={(event) => void selectFile(event.target.files?.[0])} type="file" />
          </label>
          {fileError && <p className="identity-error" role="alert">{fileError}</p>}
          {proof && (
            <figure className="transfer-preview">
              <img alt={`Vista previa de ${fileName}`} height="220" src={`data:${proof.mimeType};base64,${proof.dataBase64}`} width="220" />
              <figcaption>{fileName}</figcaption>
            </figure>
          )}
          {error && <p className="identity-error" role="alert">{error}</p>}
          <div className="transfer-actions">
            <button className="secondary-button" disabled={pending} onClick={onClose} type="button">Cancelar</button>
            <button aria-busy={pending} className="identity-submit" disabled={pending || blocked} type="submit">
              {pending ? 'Enviando…' : 'Enviar foto y crear pedido'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
