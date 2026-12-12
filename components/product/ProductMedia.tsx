"use client";
import { useState } from "react";
import { youtubeId } from "@/lib/media";

/** A video that loads nothing from YouTube until it is played. */
export function Video({ url, title, autoPlay = false }: { url: string; title: string; autoPlay?: boolean }) {
  const [play, setPlay] = useState(autoPlay);
  const yt = youtubeId(url);
  if (!yt) return <video className="px-video" src={url} controls playsInline preload="metadata" autoPlay={autoPlay} aria-label={title} />;
  if (play) {
    return (
      <iframe className="px-video" src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0`} title={title}
        allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen />
    );
  }
  return (
    <button type="button" className="px-video px-poster" onClick={() => setPlay(true)} aria-label={`Play video: ${title}`}>
      <img src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} alt="" loading="lazy" />
      <i aria-hidden="true">▶</i>
    </button>
  );
}

/** Main photo with a strip of thumbnails; videos are in the same strip. */
export function Gallery({ images, videos, name, badge }: { images: string[]; videos: string[]; name: string; badge: React.ReactNode }) {
  const [cur, setCur] = useState(0);
  const total = images.length + videos.length;
  const video = cur >= images.length ? videos[cur - images.length] : null;
  return (
    <div className={"px-gal" + (total > 1 ? " has-thumbs" : "")}>
      {total > 1 && (
        <div className="px-thumbs">
          {images.map((u, k) => (
            <button key={u} type="button" className={k === cur ? "on" : undefined} aria-label={`Photo ${k + 1}`} aria-pressed={k === cur} onClick={() => setCur(k)}>
              <img src={u} alt="" />
            </button>
          ))}
          {videos.map((u, j) => {
            const k = images.length + j, yt = youtubeId(u);
            return (
              <button key={u} type="button" className={"vid" + (k === cur ? " on" : "")} aria-label={`Video ${j + 1}`} aria-pressed={k === cur} onClick={() => setCur(k)}>
                {yt && <img src={`https://i.ytimg.com/vi/${yt}/default.jpg`} alt="" />}
                <i aria-hidden="true">▶</i>
              </button>
            );
          })}
        </div>
      )}
      <div className="px-stage">
        {video ? <Video key={video} url={video} title={`${name} video`} autoPlay /> : <img src={images[cur]} alt={name} decoding="async" fetchPriority="high" />}
        {!video && badge}
      </div>
    </div>
  );
}
