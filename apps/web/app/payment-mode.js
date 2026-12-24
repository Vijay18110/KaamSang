import { useEffect, useState } from 'react';

export default function PaymentMode() {
  const [mode, setMode] = useState('');
  useEffect(() => {
    const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
    fetch(base + '/payments/config').then(r=>r.json()).then(data=>setMode(data.mode)).catch(()=>setMode('unavailable'));
  }, []);
  if (!mode) return null;
  return <p role="status">
    {mode === 'demo' ? 'Demo checkout. No money will move. Use sample details only.'
      : mode === 'razorpay' ? 'Complete payment in Razorpay. Enter payment credentials only there.'
      : 'Payments are currently unavailable.'}
  </p>;
}
