'use client';

import React from 'react';
import { MeshGradient } from '@paper-design/shaders-react';

const SHADER_COLORS = ['#0f172a', '#161e3a', '#2b1657', '#0d1324'];

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}

const ShaderBg: React.FC = () => {
  const [ready, setReady] = React.useState(false);
  const [reduced, setReduced] = React.useState(false);

  React.useEffect(() => {
    if (!hasWebGL()) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(media.matches);
    setReady(true);

    const handleChange = (event: MediaQueryListEvent) => {
      setReduced(event.matches);
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-brand-dark"
    >
      {ready && (
        <MeshGradient
          colors={SHADER_COLORS}
          distortion={0.65}
          swirl={0.22}
          grainMixer={0.14}
          grainOverlay={0.04}
          speed={reduced ? 0 : 0.14}
          scale={1.1}
          maxPixelCount={1920 * 1080}
          style={{ width: '100%', height: '100%' }}
        />
      )}
      <div className="absolute inset-0 bg-linear-to-b from-brand-dark/15 via-transparent to-brand-dark/40" />
    </div>
  );
};

export default ShaderBg;
