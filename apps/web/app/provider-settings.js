'use client';
import { useEffect, useState } from 'react';

async function enablePush({config, vapidKey}) {
  if (!('serviceWorker' in navigator) || !('Notification' in window)) throw Error('Push is unavailable in this browser');
  if (await Notification.requestPermission() !== 'granted') throw Error('Notifications permission required');
  const sdk = 'https://www.gstatic.com/firebasejs/11.10.0/';
  const app = await import(/* webpackIgnore: true */ sdk + 'firebase-app.js');
  const fcm = await import(/* webpackIgnore: true */ sdk + 'firebase-messaging.js');
  const firebase = app.getApps()[0] || app.initializeApp(config);
  const registration = await navigator.serviceWorker.register('/kaamsang-push.js', {scope:'/kaamsang-push/'});
  return fcm.getToken(fcm.getMessaging(firebase), {vapidKey, serviceWorkerRegistration:registration});
}

export default function ProviderSettings({ call, phone }) {
  const [otp,setOtp] = useState(null);
  const [push,setPush] = useState(null);
  const [sent,setSent] = useState(false);
  const [code,setCode] = useState('');
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    setSent(false);
    setCode('');
    setOtp(null);
    Promise.all([call('/me/verification'),call('/me/push')]).then(([status,device])=>{
      if(active){ setOtp(status); setPush(device); }
    }).catch(()=>{if(active)setNotice('Unable to load verification settings');});
    return ()=>{active=false;};
  },[phone]);

  async function run(action) {
    setBusy(true);
    setNotice('');
    try { await action(); } catch(error) { setNotice(error.message); } finally { setBusy(false); }
  }
  async function verify(check) {
    const result = await call('/me/verification','POST',check ? {code} : {});
    setSent(!result.verified);
    setOtp({...otp,verified:result.verified});
    setCode('');
    setNotice(result.verified ? 'Mobile number verified.' : 'Code sent to your saved number.');
  }
  async function togglePush() {
    const result = push.enabled ? await call('/me/push','DELETE')
      : await call('/me/push','PUT',{token:await enablePush(push.settings)});
    setPush({...push,enabled:result.enabled});
  }
  if(!otp?.enabled && !push?.settings && !notice)return null;
  return <div className="span-full">
    {otp?.enabled && <div>
      {otp.verified ? <strong>Mobile number verified</strong> : !phone ? <p>Save a mobile number to verify it.</p> : <>
        <button type="button" className="button outline small" disabled={busy} onClick={()=>run(()=>verify(false))}>
          {sent?'Resend code':'Verify saved number'}
        </button>
        {sent && <>
          <label>SMS code <input inputMode="numeric" autoComplete="one-time-code" maxLength={10}
            value={code} onChange={event=>setCode(event.target.value)} /></label>
          <button className="button dark small" type="button" disabled={busy||!code} onClick={()=>run(()=>verify(true))}>Check code</button>
        </>}
      </>}
    </div>}
    {push?.settings && <button type="button" className="button outline small" disabled={busy} onClick={()=>run(togglePush)}>
      {push.enabled?'Turn off push notifications':'Enable push on this browser'}
    </button>}
    <p role="status">{notice}</p>
  </div>;
}
