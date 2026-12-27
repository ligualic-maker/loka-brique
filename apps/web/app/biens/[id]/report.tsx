'use client';
import { useState } from 'react';

const motifs: [string, string][] = [
  ['fraud', 'Fraude ou arnaque'],
  ['duplicate', 'Annonce en double'],
  ['unavailable', 'Bien indisponible'],
  ['misleading', 'Informations trompeuses'],
  ['other', 'Autre problème'],
];

export default function Report({ id }: { id: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [reason, setReason] = useState('fraud');
  const [details, setDetails] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function envoyer() {
    const token = sessionStorage.getItem('loka_access');
    if (!token) { setMsg('Connectez-vous pour signaler cette annonce.'); return; }
    if (details.trim().length < 3) { setMsg('Décrivez le problème en quelques mots.'); return; }
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/v1/trust/properties/' + id + '/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ reason, details: details.trim() }),
      });
      if (r.ok) { setMsg('Merci, signalement envoyé. Notre équipe va vérifier.'); setOuvert(false); }
      else if (r.status === 401) setMsg('Session expirée, reconnectez-vous.');
     else { const j = await r.json().catch(() => ({})); setMsg('Refusé : ' + (Array.isArray(j.message) ? j.message.join(', ') : j.message || r.status)); };
    } catch { setMsg('Erreur de connexion, réessayez.'); }
    setBusy(false);
  }

  return (
    <div style={{ marginTop: 24, borderTop: '1px solid #ddd', paddingTop: 16 }}>
      {!ouvert && (
        <button onClick={() => setOuvert(true)} style={{ background: 'none', border: 'none', color: '#b00', cursor: 'pointer', padding: 0 }}>
          ⚠ Signaler cette annonce
        </button>
      )}
      {ouvert && (
        <div style={{ display: 'grid', gap: 10, maxWidth: 480 }}>
          <label>Motif
            <select value={reason} onChange={e => setReason(e.target.value)} style={{ display: 'block', width: '100%', padding: 8, marginTop: 4 }}>
              {motifs.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label>Détails
            <textarea value={details} onChange={e => setDetails(e.target.value)} maxLength={2000} rows={3}
              placeholder="Expliquez le problème…" style={{ display: 'block', width: '100%', padding: 8, marginTop: 4 }} />
          </label>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={envoyer} disabled={busy} style={{ padding: '8px 16px' }}>
              {busy ? 'Envoi…' : 'Envoyer le signalement'}
            </button>
            <button onClick={() => setOuvert(false)} style={{ padding: '8px 16px' }}>Annuler</button>
          </div>
        </div>
      )}
      {msg && <p>{msg}</p>}
    </div>
  );
}
