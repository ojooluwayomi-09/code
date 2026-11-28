'use client';

import { useState } from 'react';
import { toEmbedUrl } from '../video';

/** Loads the video player only when the visitor taps play, which saves mobile data. */
export function VideoIntro({ url, name }: { url: string; name: string }) {
  const [playing, setPlaying] = useState(false);
  const embed = toEmbedUrl(url);
  if (!embed) return null;
  return (
    <div className="aspect-video w-full overflow-hidden rounded-card bg-brand-900">
      {playing ? (
        <iframe
          src={`${embed}${embed.includes('?') ? '&' : '?'}autoplay=1`}
          title={`${name}'s video introduction`}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          className="h-full w-full"
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} className="flex h-full w-full flex-col items-center justify-center gap-3 text-white">
          <span aria-hidden className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-2xl text-on-accent">▶</span>
          <span className="font-bold">Watch {name.split(' ')[0]}&apos;s 60-second intro</span>
        </button>
      )}
    </div>
  );
}
