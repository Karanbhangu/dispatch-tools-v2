import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { MeshTransmissionMaterial, Environment, Sphere } from '@react-three/drei';

function LiquidGlassMesh({ isDarkMode }) {
    const meshRef = useRef();

    useFrame((state) => {
        const t = state.clock.getElapsedTime();
        meshRef.current.rotation.y = Math.sin(t / 2) * 0.15;
        meshRef.current.rotation.x = Math.cos(t / 2) * 0.15;
        meshRef.current.position.y = Math.sin(t * 3) * 0.05;
    });

    return (
        <>
            <Environment preset="city" />
            <Sphere ref={meshRef} args={[1.2, 64, 64]} scale={[1.8, 0.7, 0.5]}>
                <MeshTransmissionMaterial
                    backside
                    samples={4}
                    thickness={2}
                    chromaticAberration={0.06}
                    anisotropy={0.1}
                    distortion={0.3}
                    distortionScale={0.5}
                    temporalDistortion={0.1}
                    color={isDarkMode ? '#0a84ff' : '#007aff'}
                    transmission={1}
                    roughness={0.15}
                    ior={1.5}
                />
            </Sphere>
        </>
    );
}

export default function LiquidBlob({ isDarkMode }) {
    return (
        <Canvas camera={{ position: [0, 0, 4], fov: 40 }}>
            <LiquidGlassMesh isDarkMode={isDarkMode} />
        </Canvas>
    );
}
