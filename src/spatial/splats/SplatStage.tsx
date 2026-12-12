import { OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';

type FrameControls = { target: THREE.Vector3; update: () => void };

function pathOf(url: string): string {
  return (url.startsWith('/') ? url : new URL(url).pathname).split(/[?#]/)[0].toLowerCase();
}

function SplatContent(props: {
  url: string;
  phone: boolean;
  onProgress: (ratio: number) => void;
  onReady: () => void;
  onError: (message: string) => void;
}) {
  const { gl, scene, camera } = useThree();
  const controlsRef = useRef<FrameControls | null>(null);
  const handlers = useRef(props);
  handlers.current = props;
  const { url, phone } = props;

  useEffect(() => {
    let dead = false;
    const spark = new SparkRenderer({ renderer: gl });
    const mesh = new SplatMesh({
      url,
      lod: true,
      lodScale: phone ? 0.45 : 1,
      paged: pathOf(url).endsWith('.rad'),
      onProgress: (event) => {
        if (dead || !event.lengthComputable || event.total <= 0) return;
        handlers.current.onProgress(event.loaded / event.total);
      },
    });
    scene.add(spark);
    scene.add(mesh);
    mesh.initialized
      .then((ready) => {
        if (dead) return;
        if (camera instanceof THREE.PerspectiveCamera) {
          const box = ready.getBoundingBox(true);
          if (!box.isEmpty()) {
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());
            const radius = Math.max(size.x, size.y, size.z, 0.2);
            camera.position.set(center.x, center.y + radius * 0.2, center.z + radius * 1.8);
            camera.near = Math.max(0.01, radius / 200);
            camera.far = radius * 50;
            camera.updateProjectionMatrix();
            camera.lookAt(center);
            controlsRef.current?.target.copy(center);
            controlsRef.current?.update();
          }
        }
        handlers.current.onReady();
      })
      .catch((error: unknown) => {
        if (dead) return;
        const message = error instanceof Error ? error.message : 'The photoreal file could not be loaded.';
        handlers.current.onError(message);
      });
    return () => {
      dead = true;
      scene.remove(mesh);
      scene.remove(spark);
      mesh.dispose();
      spark.dispose();
    };
  }, [camera, gl, phone, scene, url]);

  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <OrbitControls
      ref={(value) => {
        controlsRef.current = value;
      }}
      makeDefault
      enableDamping={!reduce}
    />
  );
}

export function SplatStage(props: {
  url: string;
  onProgress: (ratio: number) => void;
  onReady: () => void;
  onError: (message: string) => void;
}) {
  const phone = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
  return (
    <Canvas
      frameloop="always"
      dpr={phone ? 1 : [1, 1.5]}
      gl={{ antialias: false, alpha: false }}
      camera={{ fov: 60, near: 0.01, far: 1000, position: [0, 0.4, 2.4] }}
      style={{ width: '100%', height: '100%', display: 'block' }}
      onCreated={({ gl }) => gl.setClearColor('#141415')}
    >
      <SplatContent
        url={props.url}
        phone={phone}
        onProgress={props.onProgress}
        onReady={props.onReady}
        onError={props.onError}
      />
    </Canvas>
  );
}
