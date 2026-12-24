import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';

// First-launch Licence Agreement modal displaying the ACTUAL repository LICENSE file
// (MIT License, Copyright (c) 2026 JoJo26josh). Never invents legal terms.
// Persists acceptance in Electron userData (desktop) and localStorage so subsequent launches skip it.

export const LICENSE_STORAGE_KEY = 'churchflow_license_accepted_v1';

// Exact verbatim contents of /LICENSE in this repository (used as fallback when running on static web without IPC)
const REPO_MIT_LICENSE = `MIT License

Copyright (c) 2026 JoJo26josh

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

interface LicenseModalProps {
  open: boolean;
  licenseText?: string;
  onAccept: () => Promise<void> | void;
}

export const LicenseModal: React.FC<LicenseModalProps> = ({ open, licenseText, onAccept }) => {
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const displayLicense = (licenseText && licenseText.trim()) || REPO_MIT_LICENSE;

  const handleAccept = async () => {
    if (!checked || saving) return;
    setSaving(true);
    try {
      await onAccept();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="ChurchFlow AI Licence Agreement"
    >
      <div className="w-full max-w-xl rounded-2xl border border-charcoal-600 bg-charcoal-900 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-charcoal-750 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-white">ChurchFlow AI — Licence Agreement</h1>
            <p className="text-[11px] text-slate-400">
              Please review and accept the project licence before continuing.
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-charcoal-750 bg-charcoal-950 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
            {displayLicense}
          </pre>

          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-200 select-none">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-indigo-500"
            />
            <span>I have read and accept the ChurchFlow AI licence agreement (MIT License).</span>
          </label>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!checked || saving}
              onClick={handleAccept}
              className="rounded-xl bg-gradient-to-r from-accent-blue to-purple-600 px-5 py-2.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-40"
            >
              {saving ? 'Saving…' : 'Accept and Continue'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
