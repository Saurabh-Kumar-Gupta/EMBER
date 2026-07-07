import wave
import struct
import math
import random
import os

out_dir = '/Users/guptaji/.gemini/antigravity/brain/b0894256-72e0-49b4-8ca0-d94e21454309'

def save_wav(filename, samples, sample_rate=44100):
    filepath = os.path.join(out_dir, filename)
    with wave.open(filepath, 'w') as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)
        wav_file.setframerate(sample_rate)
        packed = bytearray()
        for s in samples:
            val = int(max(-1.0, min(1.0, s)) * 32767)
            packed.extend(struct.pack('<h', val))
        wav_file.writeframes(packed)

SR = 44100

def envelope(t, attack, decay):
    if t < attack: return t / attack
    t -= attack
    if t < decay: return 1.0 - (t / decay)
    return 0

# --- Submit Sounds (Zings / Chimes) ---
# 1. Sine glide up
s1 = []
dur = 0.15
for i in range(int(SR * dur)):
    t = i / SR
    f = 400 + 800 * (t/dur)
    env = envelope(t, 0.01, dur-0.01)
    s1.append(math.sin(2 * math.pi * f * t) * env * 0.4)
save_wav('submit_1.wav', s1)

# 2. Major 3rd Chime (FM)
s2 = []
dur = 0.3
for i in range(int(SR * dur)):
    t = i / SR
    env = math.exp(-t * 15)
    wave1 = math.sin(2 * math.pi * 523.25 * t) # C5
    wave2 = math.sin(2 * math.pi * 659.25 * t) # E5
    s2.append((wave1 + wave2) * env * 0.2)
save_wav('submit_2.wav', s2)

# 3. Soft pop up
s3 = []
dur = 0.1
for i in range(int(SR * dur)):
    t = i / SR
    f = 800 + 400 * math.sin(t * math.pi / dur)
    env = envelope(t, 0.01, dur-0.01)
    s3.append(math.sin(2 * math.pi * f * t) * env * 0.4)
save_wav('submit_3.wav', s3)

# 4. Bubble pop
s4 = []
dur = 0.08
for i in range(int(SR * dur)):
    t = i / SR
    f = 300 + 1000 * (t/dur)
    env = math.exp(-t * 40)
    s4.append(math.sin(2 * math.pi * f * t) * env * 0.5)
save_wav('submit_4.wav', s4)

# 5. Bright spark
s5 = []
dur = 0.2
for i in range(int(SR * dur)):
    t = i / SR
    f = 1200 + 800 * math.exp(-t * 20)
    env = math.exp(-t * 20)
    s5.append(math.sin(2 * math.pi * f * t) * env * 0.3)
save_wav('submit_5.wav', s5)


# --- Cross Out (Scratch / Paper) ---
def noise_burst(dur, filter_freq, attack, decay, flutter=0):
    samples = []
    val = 0
    for i in range(int(SR * dur)):
        t = i / SR
        white = random.random() * 2 - 1
        val += (white - val) * (filter_freq / SR) # simple lowpass
        env = envelope(t, attack, decay)
        if flutter > 0: env *= (1 + 0.5 * math.sin(t * flutter))
        samples.append(val * env * 0.6)
    return samples

save_wav('cross_1.wav', noise_burst(0.15, 8000, 0.02, 0.13, 150)) # original attempt
save_wav('cross_2.wav', noise_burst(0.08, 4000, 0.01, 0.07, 0))   # short, dry thud/scratch
save_wav('cross_3.wav', noise_burst(0.2, 12000, 0.05, 0.15, 80))  # longer, brighter swish
save_wav('cross_4.wav', noise_burst(0.12, 6000, 0.01, 0.11, 300)) # fast, fluttery zip
save_wav('cross_5.wav', noise_burst(0.25, 3000, 0.08, 0.17, 50))  # deep, slow heavy marker


# --- Delete Sounds (Downward sweeps / Thuds) ---
# 1. Downward sweep
d1 = []
dur = 0.2
for i in range(int(SR * dur)):
    t = i / SR
    f = 800 - 600 * (t/dur)
    env = envelope(t, 0.01, dur-0.01)
    d1.append(math.sin(2 * math.pi * f * t) * env * 0.4)
save_wav('delete_1.wav', d1)

# 2. Deep thud
d2 = []
dur = 0.15
for i in range(int(SR * dur)):
    t = i / SR
    f = 150 - 100 * (t/dur)
    env = math.exp(-t * 30)
    d2.append(math.sin(2 * math.pi * f * t) * env * 0.6)
save_wav('delete_2.wav', d2)

# 3. Double descending chime
d3 = []
dur = 0.3
for i in range(int(SR * dur)):
    t = i / SR
    env = math.exp(-t * 15)
    wave1 = math.sin(2 * math.pi * 440 * t) # A4
    wave2 = math.sin(2 * math.pi * 329.6 * t) # E4
    d3.append((wave1 + wave2) * env * 0.2)
save_wav('delete_3.wav', d3)

# 4. Crumple/Crunch (filtered noise)
d4 = noise_burst(0.2, 2000, 0.02, 0.18, 500)
save_wav('delete_4.wav', d4)

# 5. Hollow pop down
d5 = []
dur = 0.12
for i in range(int(SR * dur)):
    t = i / SR
    f = 400 * math.exp(-t * 40)
    env = math.exp(-t * 20)
    d5.append(math.sin(2 * math.pi * f * t) * env * 0.5)
save_wav('delete_5.wav', d5)

print("All 15 sound variations generated in artifacts directory.")
