import { lazy, Suspense, useEffect, useState } from 'react';

// The feedback panel's code loads only the first time someone taps Feedback,
// so it adds nothing to the first page load.
const FeedbackDrawer = lazy(() => import('./FeedbackDrawer.jsx'));

export const openFeedback = (topic) => window.dispatchEvent(new CustomEvent('alpine:feedback', { detail: { topic } }));

export default function FeedbackHost() {
  const [first, setFirst] = useState(null); // the first open request, kept until the panel has loaded
  useEffect(() => {
    const on = (e) => setFirst((f) => f ?? { topic: e.detail?.topic ?? '' });
    window.addEventListener('alpine:feedback', on);
    return () => window.removeEventListener('alpine:feedback', on);
  }, []);
  if (!first) return null;
  return <Suspense fallback={null}><FeedbackDrawer startTopic={first.topic} /></Suspense>;
}
