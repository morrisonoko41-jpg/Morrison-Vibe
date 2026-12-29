import React, { useState } from 'react';
import { ArrowLeft, Bot, Megaphone, Search, ShieldCheck, Sparkles, Users, Video, LockKeyhole } from 'lucide-react';
import { supabase, backendReady } from './lib/supabase';

export default function CreatorHub({ onBack, user, notify }) {
  const [creator, setCreator] = useState('');
  const [campaign, setCampaign] = useState(false);
  const [busy, setBusy] = useState(false);
  const [agents, setAgents] = useState(500);
  const isSuperAdmin = user?.app_metadata?.role === 'super_admin';

  async function launchCampaign(e) {
    e.preventDefault();
    const handle = creator.trim().replace(/^@/, '');
    if (!handle) return;
    if (!supabase || !user?.id) return notify('Connect the Morrison Vibe backend and sign in to launch campaigns.');
    setBusy(true);
    const { error } = await supabase.from('promotion_campaigns').insert({
      requested_by: user.id,
      target_username: handle,
      objective: 'discovery',
    });
    setBusy(false);
    if (error) return notify(error.message);
    setCreator('');
    setCampaign(true);
    notify('Promotion request submitted for review.');
  }

  return <section className="page creator-hub">
    <button className="backline" onClick={onBack}><ArrowLeft size={17}/> Back</button>
    <small className="eyebrow">CREATOR GROWTH & AUTOMATION</small>
    <h1>Creator Hub</h1>
    <div className="hub-hero"><div className="hub-icon"><Sparkles/></div><div><b>Grow with real discovery</b><p>Promote creators to interested viewers. No fake likes, spam comments or hidden bot engagement.</p></div></div>

    <div className="hub-card">
      <div className="hub-title"><Megaphone/><span><b>Creator Promotion Command</b><small>Request a discovery campaign for a creator</small></span></div>
      <form onSubmit={launchCampaign}>
        <label>Creator username</label>
        <div className="search"><Search/><input value={creator} onChange={e=>setCreator(e.target.value)} placeholder="Enter @username"/></div>
        <button className="primary wide" disabled={busy}>{busy?'Submitting…':'Request promotion'}</button>
      </form>
      <small className="note">Campaigns recommend videos to people who may enjoy them, feature selected content and measure genuine views. They do not manufacture likes or comments.</small>
      {campaign && <div className="success-note">Your campaign request is in the queue.</div>}
    </div>

    <div className="hub-card">
      <div className="hub-title"><Bot/><span><b>AI Creator Agents</b><small>Transparent content assistants</small></span></div>
      <div className="agent-count"><strong>{agents}</strong><span>agent slots planned</span></div>
      <div className="agent-grid"><span>✓ Schedule original videos</span><span>✓ Draft captions & hashtags</span><span>✓ Share licensed content</span><span>✓ Suggest relevant comments</span><span>✓ Flag harmful content</span><span>✓ Report creator trends</span></div>
      <div className="guardrail"><ShieldCheck/><span><b>Human approval required</b><small>Agents are labelled as automated. They cannot mass-like, spam-comment, impersonate users or repost content without permission.</small></span></div>
      <button className="outline wide" onClick={()=>notify('Agent scheduling will be enabled after the secure backend worker is deployed.')}>Configure agent schedules</button>
    </div>

    <div className="hub-card">
      <div className="hub-title"><ShieldCheck/><span><b>Yellow Creator Verification</b><small>Special-admin controlled</small></span></div>
      <p className="hub-copy">The yellow badge can only be granted or removed by the special admin role. Regular admins and creators cannot assign it themselves.</p>
      {isSuperAdmin ? <div className="success-note">Special admin access detected. Verification controls will appear when the admin review service is connected.</div> : <div className="guardrail"><LockKeyhole/><span><b>Restricted control</b><small>Only your server-assigned super_admin account can manage yellow badges. This cannot be enabled from the app screen.</small></span></div>}
    </div>
    <div className="backend-status"><span className={backendReady?'status-on':'status-off'}/>{backendReady?'Backend keys detected':'Backend not connected yet'} · {backendReady?'Waiting for database setup':'Preview mode'}</div>
  </section>;
}
