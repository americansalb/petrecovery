'use client';

/**
 * /geo/listen/play: a Listen game. The same screen as Script's, with a
 * voice where the sentence is (components/script/ScriptPlayClient.js).
 */

import { Suspense } from 'react';
import ScriptPlayClient from '../../components/script/ScriptPlayClient';

export default function ListenPlayPage() {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-[60] flex items-center justify-center bg-pe-canvas text-pe-muted">Loading</div>}>
      <ScriptPlayClient game="listen" />
    </Suspense>
  );
}
