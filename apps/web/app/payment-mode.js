import { useLanguage } from './language';
import { useEffect, useState } from 'react';
import { paymentConfig } from './razorpay.mjs';

export default function PaymentMode() {
  const { tr } = useLanguage();
  const [mode, setMode] = useState('');
  useEffect(() => {
    const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
    paymentConfig(base).then(data=>setMode(data.mode)).catch(()=>setMode('unavailable'));
  }, []);
  if (!mode) return null;
  return <p role="status">
    {mode === 'demo' ? tr("Demo checkout. No money will move.")
      : mode === 'test' ? tr("Razorpay test checkout. Use test details only.")
      : mode === 'unavailable' ? tr("Payments are currently unavailable.")
      : tr("Pay securely with Razorpay. Choose UPI, card or another available method in checkout.")}
  </p>;
}
