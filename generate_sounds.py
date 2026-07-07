import wave
import struct
import math
import random
import os

def create_wav(filename, num_samples, sample_rate, samples):
    with wave.open(filename, 'w') as wav_file:
        wav_file.setnchannels(1) # mono
        wav_file.setsampwidth(2) # 16-bit
        wav_file.setframerate(sample_rate)
        
        # Max amplitude is 32767 for 16-bit
        packed_samples = []
        for s in samples:
            # Clamp and convert to 16-bit int
            val = int(max(-1.0, min(1.0, s)) * 32767)
            packed_samples.append(struct.pack('<h', val))
        wav_file.writeframes(b''.join(packed_samples))

sample_rate = 44100
os.makedirs('/Users/guptaji/.gemini/antigravity/scratch/todo-app/frontend/public/sounds', exist_ok=True)

# 1. Mechanical Tick / Ratchet
# Very short, clicking transient (5ms)
tick_duration = 0.005 
tick_samples = []
for i in range(int(sample_rate * tick_duration)):
    # Random noise with steep exponential decay
    env = math.exp(-i / (sample_rate * 0.001))
    s = (random.random() * 2.0 - 1.0) * env * 0.5
    tick_samples.append(s)
create_wav('/Users/guptaji/.gemini/antigravity/scratch/todo-app/frontend/public/sounds/tick.wav', len(tick_samples), sample_rate, tick_samples)

# 2. Pencil Scratch
# ~150ms of pink-ish noise with a rough envelope
scratch_duration = 0.15
scratch_samples = []
# simple pink noise approximation
b0, b1, b2, b3, b4, b5, b6 = 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0
for i in range(int(sample_rate * scratch_duration)):
    white = random.random() * 2.0 - 1.0
    b0 = 0.99886 * b0 + white * 0.0555179
    b1 = 0.99332 * b1 + white * 0.0750759
    b2 = 0.96900 * b2 + white * 0.1538520
    b3 = 0.86650 * b3 + white * 0.3104856
    b4 = 0.55000 * b4 + white * 0.5329522
    b5 = -0.7616 * b5 - white * 0.0168980
    pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362
    b6 = white * 0.115926
    
    # Envelope: attack then uneven decay
    t = i / sample_rate
    env = 0
    if t < 0.02:
        env = t / 0.02
    else:
        env = math.exp(-(t - 0.02) * 15) * (1.0 + 0.5 * math.sin(t * 100)) # flutter
    
    scratch_samples.append(pink * env * 0.15)
create_wav('/Users/guptaji/.gemini/antigravity/scratch/todo-app/frontend/public/sounds/scratch.wav', len(scratch_samples), sample_rate, scratch_samples)

# 3. Zing (Add Task)
# Bright sine sweep up
zing_duration = 0.15
zing_samples = []
for i in range(int(sample_rate * zing_duration)):
    t = i / sample_rate
    # frequency from 400 to 1200
    freq = 400 + (800 * (t / zing_duration))
    s = math.sin(2 * math.pi * freq * t)
    
    # Envelope
    env = 0
    if t < 0.01:
        env = t / 0.01
    else:
        env = math.exp(-(t - 0.01) * 20)
        
    zing_samples.append(s * env * 0.3)
create_wav('/Users/guptaji/.gemini/antigravity/scratch/todo-app/frontend/public/sounds/zing.wav', len(zing_samples), sample_rate, zing_samples)

print("Sounds generated successfully in public/sounds/")
