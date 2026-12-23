#include "PluginProcessor.h"
#include "PluginEditor.h"
#include <cmath>
#include <algorithm>

namespace
{
constexpr double kTwoPi = 6.28318530717958647692;

struct DemoReelDef
{
    float lengthSec, speed, feedback, gain, drift, pan;
};

struct DemoPresetDef
{
    const char* id;
    const char* label;
    float saturation, wear, crosstalk, dualHeadOffset, oxidize, cascade;
    DemoReelDef reels[4];
    double notes[4];
};

static const DemoPresetDef kDemoPresets[] = {
    {
        "polyrhythm-primes", "1. Polirritmia Prima (Fitas Sinteticas)",
        1.35f, 0.24f, 0.15f, 0.00f, 0.00f, 0.00f,
        { { 3.1f, 1.0f, 0.90f, 0.80f, 0.8f, -0.65f },
          { 5.3f, 1.0f, 0.90f, 0.76f, 1.0f, -0.22f },
          { 7.1f, 1.0f, 0.92f, 0.74f, 1.1f,  0.22f },
          { 11.3f, 1.0f, 0.94f, 0.72f, 1.2f, 0.65f } },
        { 220.0, 329.63, 440.0, 293.66 }
    },
    {
        "harmonic-varispeed", "2. Oitavas & Reverso (Varispeed)",
        1.55f, 0.32f, 0.20f, 0.18f, 0.05f, 0.12f,
        { { 3.7f,  0.50f, 0.92f, 0.82f, 0.7f, -0.60f },
          { 5.9f,  1.00f, 0.88f, 0.75f, 0.9f, -0.20f },
          { 7.3f,  1.50f, 0.88f, 0.66f, 1.0f,  0.25f },
          { 8.9f, -0.75f, 0.90f, 0.72f, 1.2f,  0.65f } },
        { 164.81, 246.94, 329.63, 493.88 }
    },
    {
        "lofi-drift", "3. Fita Desgastada (Histerese & Drift)",
        2.45f, 0.68f, 0.35f, 0.08f, 0.45f, 0.18f,
        { { 2.3f,  0.75f, 0.94f, 0.78f, 1.7f, -0.55f },
          { 4.1f, -1.00f, 0.92f, 0.74f, 1.9f, -0.15f },
          { 6.7f,  0.50f, 0.95f, 0.82f, 1.6f,  0.25f },
          { 9.7f,  1.00f, 0.90f, 0.68f, 2.0f,  0.60f } },
        { 146.83, 220.0, 261.63, 392.0 }
    },
    {
        "hijaz-canon", "4. Canone Harmonico Aum. (Cabecote Duplo)",
        1.40f, 0.22f, 0.25f, 0.33f, 0.05f, 0.15f,
        { { 4.1f,  1.00f, 0.88f, 0.78f, 0.7f, -0.70f },
          { 6.1f,  0.75f, 0.90f, 0.76f, 0.9f, -0.25f },
          { 8.3f,  1.50f, 0.86f, 0.66f, 0.8f,  0.25f },
          { 12.7f, -0.50f, 0.92f, 0.74f, 1.1f, 0.70f } },
        { 146.83, 155.56, 185.0, 220.0 }
    },
    {
        "obsidian-drone", "5. Drone Obsidiana (Sub-Oitavas)",
        2.10f, 0.52f, 0.45f, 0.25f, 0.25f, 0.24f,
        { { 6.7f,  0.50f, 0.96f, 0.84f, 1.3f, -0.50f },
          { 9.7f,  0.50f, 0.95f, 0.80f, 1.5f,  0.50f },
          { 13.1f, -0.50f, 0.96f, 0.76f, 1.2f, -0.20f },
          { 17.3f, 0.67f, 0.95f, 0.74f, 1.4f,  0.20f } },
        { 110.0, 164.81, 146.83, 220.0 }
    },
    {
        "magnetic-storm", "6. Tempestade Magnetica (Crosstalk Max)",
        2.80f, 0.48f, 0.88f, 0.14f, 0.35f, 0.38f,
        { { 2.9f,  1.50f, 0.91f, 0.78f, 1.6f, -0.80f },
          { 3.1f, -1.50f, 0.91f, 0.76f, 1.7f,  0.80f },
          { 4.3f,  1.00f, 0.92f, 0.74f, 1.5f, -0.30f },
          { 4.7f, -0.75f, 0.92f, 0.72f, 1.8f,  0.30f } },
        { 196.0, 277.18, 329.63, 415.3 }
    },
    {
        "alchemical-decay", "7. Decaimento Alquimico (Oxidacao Viva)",
        1.85f, 0.55f, 0.30f, 0.22f, 0.82f, 0.20f,
        { { 3.7f,  1.00f, 0.93f, 0.80f, 1.4f, -0.60f },
          { 5.3f,  0.75f, 0.94f, 0.78f, 1.5f,  0.60f },
          { 7.9f, -1.00f, 0.92f, 0.72f, 1.3f, -0.20f },
          { 10.9f, 0.50f, 0.95f, 0.75f, 1.6f,  0.20f } },
        { 174.61, 261.63, 311.13, 392.0 }
    },
    {
        "glass-bells", "8. Sinos de Vidro (Agudos Cristalinos)",
        0.95f, 0.08f, 0.12f, 0.41f, 0.00f, 0.10f,
        { { 2.3f, 2.00f, 0.85f, 0.70f, 0.3f, -0.75f },
          { 3.7f, 1.50f, 0.88f, 0.72f, 0.4f, -0.25f },
          { 5.3f, 1.00f, 0.90f, 0.76f, 0.3f,  0.25f },
          { 8.3f, 0.75f, 0.92f, 0.78f, 0.4f,  0.75f } },
        { 329.63, 493.88, 659.25, 587.33 }
    },
    {
        "micro-glitch", "9. Micro-Cortes Relogio (Loops Curtos)",
        1.75f, 0.38f, 0.55f, 0.12f, 0.10f, 0.28f,
        { { 1.1f,  1.00f, 0.86f, 0.80f, 0.6f, -0.70f },
          { 1.7f, -1.50f, 0.88f, 0.74f, 0.8f, -0.20f },
          { 2.3f,  2.00f, 0.84f, 0.68f, 0.7f,  0.20f },
          { 2.9f, -0.75f, 0.90f, 0.76f, 0.9f,  0.70f } },
        { 261.63, 392.0, 523.25, 311.13 }
    },
    {
        "bayati-amber", "10. Ambar 3/4-Tom (Bayati)",
        1.45f, 0.28f, 0.22f, 0.29f, 0.15f, 0.14f,
        { { 4.3f,  1.00f, 0.90f, 0.80f, 0.9f, -0.60f },
          { 6.7f,  1.00f, 0.91f, 0.76f, 1.0f, -0.20f },
          { 8.9f,  0.75f, 0.92f, 0.74f, 1.1f,  0.20f },
          { 11.3f, -0.50f, 0.93f, 0.72f, 1.0f, 0.60f } },
        { 146.83, 160.18, 174.61, 220.0 }
    },
    {
        "velvet-reverse", "11. Veludo Reverso (Espelho Total)",
        1.65f, 0.42f, 0.30f, 0.37f, 0.20f, 0.16f,
        { { 3.7f, -1.00f, 0.92f, 0.80f, 1.2f, -0.65f },
          { 5.9f, -0.75f, 0.92f, 0.78f, 1.3f, -0.22f },
          { 7.3f, -1.50f, 0.90f, 0.70f, 1.1f,  0.22f },
          { 10.1f, -0.50f, 0.94f, 0.76f, 1.4f, 0.65f } },
        { 196.0, 246.94, 293.66, 392.0 }
    },
    {
        "astral-cathedral", "12. Catedral Astral (Deriva Longa)",
        1.25f, 0.18f, 0.40f, 0.47f, 0.08f, 0.22f,
        { { 7.1f,  0.75f, 0.95f, 0.80f, 0.8f, -0.75f },
          { 11.3f, 1.00f, 0.95f, 0.78f, 0.9f, -0.25f },
          { 13.7f, 0.50f, 0.96f, 0.76f, 1.0f,  0.25f },
          { 17.3f, 1.50f, 0.94f, 0.66f, 0.7f,  0.75f } },
        { 130.81, 196.0, 261.63, 329.63 }
    }
};

constexpr int kNumDemoPresets = static_cast<int>(sizeof(kDemoPresets) / sizeof(kDemoPresets[0]));

float snapRatioSpeed(float raw)
{
    static constexpr float kRatios[] = { -2.0f, -1.5f, -1.0f, -0.75f, -0.5f, 0.5f, 0.75f, 1.0f, 1.25f, 1.5f, 2.0f };
    float best = raw;
    float bestDist = 1e9f;
    for (float r : kRatios)
    {
        const float d = std::abs(r - raw);
        if (d < bestDist) { bestDist = d; best = r; }
    }
    return best;
}
} // namespace

SayrTapeAudioProcessor::SayrTapeAudioProcessor()
    : AudioProcessor(BusesProperties()
                         .withInput("Input", juce::AudioChannelSet::stereo(), true)
                         .withOutput("Output", juce::AudioChannelSet::stereo(), true)),
      apvts(*this, nullptr, "PARAMETERS", createParameterLayout())
{
    static constexpr float kDefLen[kMaxReels] = { 3.1f, 5.3f, 7.1f, 11.3f, 4.3f, 6.1f, 8.9f, 13.1f };
    static constexpr float kDefPan[kMaxReels] = { -0.65f, -0.22f, 0.22f, 0.65f, -0.45f, 0.45f, -0.8f, 0.8f };
    for (size_t i = 0; i < kMaxReels; ++i)
    {
        reels[i].lengthSec = kDefLen[i];
        reels[i].pan = kDefPan[i];
        reels[i].gain = 0.78f;
        reels[i].feedback = 0.90f;
        reels[i].drift = 1.0f;
        reels[i].speed = 1.0f;
        reels[i].loopStart = 0.0f;
        reels[i].loopEnd = 1.0f;
        atomicPhases[i].store(0.0f);
        atomicLevels[i].store(0.0f);
    }

    prepareToPlay(48000.0, 512);
    applyDemoPreset(0);
}

SayrTapeAudioProcessor::~SayrTapeAudioProcessor() = default;

juce::AudioProcessorValueTreeState::ParameterLayout SayrTapeAudioProcessor::createParameterLayout()
{
    std::vector<std::unique_ptr<juce::RangedAudioParameter>> p;

    p.push_back(std::make_unique<juce::AudioParameterFloat>("saturation", "Saturacao", 0.5f, 3.5f, 1.35f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>("wear", "Desgaste", 0.0f, 0.90f, 0.24f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>("crosstalk", "Crosstalk", 0.0f, 1.0f, 0.15f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>("dualHeadOffset", "Canone", 0.0f, 0.50f, 0.0f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>("oxidize", "Oxidacao", 0.0f, 1.0f, 0.0f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>("cascade", "Cascata", 0.0f, 0.65f, 0.0f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>("layerDepth", "Camadas FX", 0.0f, 1.0f, 0.48f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>("toneHz", "Tom", 800.0f, 16000.0f, 14000.0f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>("wetMix", "Mistura", 0.0f, 1.0f, 0.85f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>("outputTrimDb", "Saida", -12.0f, 6.0f, 0.0f));
    p.push_back(std::make_unique<juce::AudioParameterBool>("bypass", "Bypass", false));

    return { p.begin(), p.end() };
}

void SayrTapeAudioProcessor::prepareToPlay(double sampleRate, int /*samplesPerBlock*/)
{
    std::lock_guard<std::mutex> lock(stateMutex);
    currentSampleRate = sampleRate > 8000.0 ? sampleRate : 48000.0;
    maxReelSamples = static_cast<size_t>(currentSampleRate * 20.5);

    for (size_t r = 0; r < kMaxReels; ++r)
    {
        if (reelBuf[r].size() != maxReelSamples)
            reelBuf[r].assign(maxReelSamples, 0.0f);
        reelLp[r] = 0.0;
        reelWowPhase[r] = static_cast<double>(r) * 1.37;
        reelDropEnv[r] = 1.0;
    }

    static constexpr std::array<size_t, kNebulaCh> kPrimes { 1103, 1607, 2297, 3181 };
    const double srScale = currentSampleRate / 48000.0;
    for (size_t c = 0; c < kNebulaCh; ++c)
    {
        nebLen[c] = std::clamp<size_t>(static_cast<size_t>(static_cast<double>(kPrimes[c]) * srScale), 256, kNebulaMaxLen - 16);
        nebBuf[c].fill(0.0f);
        nebPos[c] = 0;
        nebLp[c] = 0.0;
    }
    revBufL.fill(0.0f);
    revBufR.fill(0.0f);
    revWritePos = 0;
    revReadPos = 0.0;
    subReadPos = 0.0;
    subLpL = 0.0; subLpR = 0.0;
    shimmerDc = 0.0;
    masterToneLpL = 0.0;
    masterToneLpR = 0.0;
}

void SayrTapeAudioProcessor::releaseResources() {}

bool SayrTapeAudioProcessor::isBusesLayoutSupported(const BusesLayout& layouts) const
{
    const auto& mainOut = layouts.getMainOutputChannelSet();
    return mainOut == juce::AudioChannelSet::mono() || mainOut == juce::AudioChannelSet::stereo();
}

float SayrTapeAudioProcessor::nextWhiteNoise()
{
    rngState ^= rngState << 13;
    rngState ^= rngState >> 17;
    rngState ^= rngState << 5;
    return (static_cast<float>(rngState & 0x00FFFFFFu) / 8388608.0f) - 1.0f;
}

double SayrTapeAudioProcessor::readHermite(const std::vector<float>& buf, double pos, size_t len) const
{
    if (len < 4 || buf.size() < len)
        return 0.0;

    double w = std::fmod(pos, static_cast<double>(len));
    if (w < 0.0) w += static_cast<double>(len);

    const size_t i1 = static_cast<size_t>(w) % len;
    const size_t i0 = (i1 + len - 1) % len;
    const size_t i2 = (i1 + 1) % len;
    const size_t i3 = (i1 + 2) % len;
    const double t = w - std::floor(w);

    const double y0 = static_cast<double>(buf[i0]);
    const double y1 = static_cast<double>(buf[i1]);
    const double y2 = static_cast<double>(buf[i2]);
    const double y3 = static_cast<double>(buf[i3]);

    const double c0 = y1;
    const double c1 = 0.5 * (y2 - y0);
    const double c2 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3;
    const double c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);

    const double v = ((c3 * t + c2) * t + c1) * t + c0;
    return std::isfinite(v) ? v : 0.0;
}

void SayrTapeAudioProcessor::synthesizeBufferIntoReel(int reelIdx, double lengthSec, double baseFreq, bool additiveBlend)
{
    if (reelIdx < 0 || reelIdx >= static_cast<int>(kMaxReels))
        return;

    auto& buf = reelBuf[static_cast<size_t>(reelIdx)];
    if (buf.size() < maxReelSamples)
        buf.assign(maxReelSamples, 0.0f);

    const size_t n = std::clamp<size_t>(static_cast<size_t>(lengthSec * currentSampleRate), 2048, maxReelSamples - 16);
    if (additiveBlend)
    {
        for (size_t i = 0; i < n; ++i)
            buf[i] *= 0.68f; // preserve existing layer cleanly before blending new stratum
    }
    else
    {
        std::fill(buf.begin(), buf.begin() + static_cast<std::ptrdiff_t>(n), 0.0f);
    }

    const int hitCount = (reelIdx % 4 == 3) ? 2 : 3;
    const float blendScale = additiveBlend ? 0.62f : 1.0f;
    for (int h = 0; h < hitCount; ++h)
    {
        const size_t startIdx = static_cast<size_t>(std::floor(((static_cast<double>(h) + 0.12 * reelIdx) / hitCount) * static_cast<double>(n))) % n;
        const double freq = baseFreq * (h == 1 ? 1.5 : (h == 2 ? 1.25 : 1.0));
        const double decaySec = std::min(lengthSec * 0.42, 0.9 + (reelIdx % 4) * 0.45);
        const size_t decayFrames = std::min<size_t>(n, static_cast<size_t>(decaySec * currentSampleRate));

        for (size_t i = 0; i < decayFrames; ++i)
        {
            const size_t idx = (startIdx + i) % n;
            const double t = static_cast<double>(i) / currentSampleRate;
            const double attack = std::min(1.0, static_cast<double>(i) / (0.012 * currentSampleRate));
            const double env = attack * std::exp(-t / std::max(0.05, decaySec * 0.36));
            const double s =
                0.62 * std::sin(kTwoPi * freq * t) +
                0.24 * std::sin(kTwoPi * freq * 2.0 * t + 0.4) * std::exp(-t * 4.0) +
                0.10 * std::sin(kTwoPi * freq * 3.0 * t) * std::exp(-t * 7.0);
            buf[idx] = std::clamp(buf[idx] + static_cast<float>(s * env * 0.46) * blendScale, -1.2f, 1.2f);
        }
    }

    if ((reelIdx % 4) >= 2)
    {
        const double droneF = baseFreq * 0.5;
        for (size_t i = 0; i < n; ++i)
        {
            const double t = static_cast<double>(i) / currentSampleRate;
            const double lfo = 0.5 + 0.5 * std::sin((kTwoPi * static_cast<double>(i)) / static_cast<double>(n));
            buf[i] = std::clamp(buf[i] + static_cast<float>(0.14 * lfo * std::sin(kTwoPi * droneF * t)) * blendScale, -1.2f, 1.2f);
        }
    }

    if (!additiveBlend)
    {
        const size_t fade = std::min<size_t>(static_cast<size_t>(currentSampleRate * 0.015), n / 10);
        for (size_t i = 0; i < fade; ++i)
        {
            const float w = static_cast<float>(0.5 * (1.0 - std::cos((3.14159265 * static_cast<double>(i)) / static_cast<double>(fade))));
            buf[i] *= w;
            buf[n - 1 - i] *= w;
        }
        reelPos[static_cast<size_t>(reelIdx)] = 0.0;
    }
}

void SayrTapeAudioProcessor::processBlock(juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midiMessages)
{
    juce::ScopedNoDenormals noDenormals;

    const int numSamples = buffer.getNumSamples();
    const int numCh = buffer.getNumChannels();
    if (numSamples <= 0 || numCh <= 0)
        return;

    std::unique_lock<std::mutex> lock(stateMutex, std::try_to_lock);
    if (!lock.owns_lock())
    {
        buffer.clear();
        return;
    }

    for (const auto meta : midiMessages)
    {
        const auto msg = meta.getMessage();
        if (msg.isNoteOn())
        {
            const double hz = juce::MidiMessage::getMidiNoteInHertz(msg.getNoteNumber());
            synthesizeBufferIntoReel(activeReel, reels[static_cast<size_t>(activeReel)].lengthSec, hz, true);
        }
    }

    const float saturation = apvts.getRawParameterValue("saturation")->load();
    const float wear = apvts.getRawParameterValue("wear")->load();
    const float crosstalk = apvts.getRawParameterValue("crosstalk")->load();
    const float dualHead = apvts.getRawParameterValue("dualHeadOffset")->load();
    const float oxidize = apvts.getRawParameterValue("oxidize")->load();
    const float cascade = apvts.getRawParameterValue("cascade")->load();
    const float layerDepth = apvts.getRawParameterValue("layerDepth")->load();
    const float toneHz = apvts.getRawParameterValue("toneHz")->load();
    const float wetMix = apvts.getRawParameterValue("wetMix")->load();
    const bool bypassed = apvts.getRawParameterValue("bypass")->load() >= 0.5f;
    const float trimLin = std::pow(10.0f, apvts.getRawParameterValue("outputTrimDb")->load() / 20.0f);

    const float* inL = buffer.getReadPointer(0);
    const float* inR = numCh > 1 ? buffer.getReadPointer(1) : inL;
    float* dstL = buffer.getWritePointer(0);
    float* dstR = numCh > 1 ? buffer.getWritePointer(1) : nullptr;

    if (bypassed)
    {
        for (int i = 0; i < numSamples; ++i)
        {
            dstL[i] = inL[i] * trimLin;
            if (dstR != nullptr) dstR[i] = inR[i] * trimLin;
        }
        return;
    }

    const int count = std::clamp(activeCount, 1, static_cast<int>(kMaxReels));
    bool anySolo = false;
    for (int r = 0; r < count; ++r)
        if (reels[static_cast<size_t>(r)].solo) anySolo = true;

    std::array<size_t, kMaxReels> reelLen {};
    for (int r = 0; r < count; ++r)
        reelLen[static_cast<size_t>(r)] = std::clamp<size_t>(
            static_cast<size_t>(static_cast<double>(reels[static_cast<size_t>(r)].lengthSec) * currentSampleRate),
            2048, maxReelSamples - 16);

    const double wearCut = std::clamp(14000.0 - static_cast<double>(wear) * 12400.0, 900.0, currentSampleRate * 0.44);
    const double wearLpCoeff = 1.0 - std::exp(-kTwoPi * wearCut / currentSampleRate);
    const double toneCoeff = 1.0 - std::exp(-kTwoPi * std::clamp(static_cast<double>(toneHz), 800.0, 16000.0) / currentSampleRate);
    const double motorSmooth = 1.0 - std::exp(-1.0 / (currentSampleRate * 0.18));
    const double nebLpCoeff = 1.0 - std::exp(-kTwoPi * 3600.0 / currentSampleRate);
    const double subLpCoeff = 1.0 - std::exp(-kTwoPi * 420.0 / currentSampleRate);

    float blockOutPeak = 0.0f;
    std::array<float, kMaxReels> blockLevels {};

    for (int i = 0; i < numSamples; ++i)
    {
        const double extL = std::isfinite(inL[i]) ? std::clamp(static_cast<double>(inL[i]), -4.0, 4.0) : 0.0;
        const double extR = std::isfinite(inR[i]) ? std::clamp(static_cast<double>(inR[i]), -4.0, 4.0) : 0.0;
        const double extMono = 0.5 * (extL + extR);

        motorSpeed += motorSmooth * (motorTarget - motorSpeed);
        if (motorTarget < 0.01 && motorSpeed < 0.002)
            motorSpeed = 0.0;

        std::array<double, kMaxReels> tap {};
        for (int r = 0; r < count; ++r)
        {
            const auto& rs = reels[static_cast<size_t>(r)];
            const size_t len = reelLen[static_cast<size_t>(r)];
            const double loopMin = static_cast<double>(rs.loopStart) * static_cast<double>(len);
            const double loopMax = std::max(loopMin + 512.0, static_cast<double>(rs.loopEnd) * static_cast<double>(len));
            const double span = loopMax - loopMin;

            reelWowPhase[static_cast<size_t>(r)] += kTwoPi * (0.35 + static_cast<double>(r) * 0.13) / currentSampleRate;
            if (reelWowPhase[static_cast<size_t>(r)] > kTwoPi) reelWowPhase[static_cast<size_t>(r)] -= kTwoPi;
            const double wowMod = std::sin(reelWowPhase[static_cast<size_t>(r)]) * static_cast<double>(rs.drift) * 0.016;

            double s = readHermite(reelBuf[static_cast<size_t>(r)], reelPos[static_cast<size_t>(r)], len);

            if (dualHead > 0.005f)
            {
                const double canonPos = loopMin + std::fmod((reelPos[static_cast<size_t>(r)] - loopMin) + static_cast<double>(dualHead) * span, span);
                s = s * 0.72 + readHermite(reelBuf[static_cast<size_t>(r)], canonPos, len) * 0.52;
            }

            if (oxidize > 0.02f)
            {
                const double prob = 0.00045 * static_cast<double>(oxidize);
                if (std::abs(nextWhiteNoise()) > (1.0 - prob))
                    reelDropEnv[static_cast<size_t>(r)] *= (0.35 + 0.5 * (1.0 - static_cast<double>(oxidize)));
                reelDropEnv[static_cast<size_t>(r)] += 0.003 * (1.0 - reelDropEnv[static_cast<size_t>(r)]);
                s *= reelDropEnv[static_cast<size_t>(r)];
            }

            reelLp[static_cast<size_t>(r)] += wearLpCoeff * (s - reelLp[static_cast<size_t>(r)]);
            double shaped = std::tanh(reelLp[static_cast<size_t>(r)] * static_cast<double>(saturation)) / std::max(0.85, static_cast<double>(saturation) * 0.78);
            if (!std::isfinite(shaped)) shaped = 0.0;
            tap[static_cast<size_t>(r)] = shaped;

            if (motorSpeed > 0.0005)
            {
                const double step = static_cast<double>(rs.speed) * (1.0 + wowMod) * motorSpeed;
                double nextP = reelPos[static_cast<size_t>(r)] + step;
                if (nextP >= loopMax) nextP = loopMin + std::fmod(nextP - loopMin, span);
                else if (nextP < loopMin) nextP = loopMax - std::fmod(loopMin - nextP, span);
                reelPos[static_cast<size_t>(r)] = std::clamp(nextP, loopMin, loopMax - 1.0);
            }
        }

        double sumL = 0.0;
        double sumR = 0.0;
        for (int r = 0; r < count; ++r)
        {
            const auto& rs = reels[static_cast<size_t>(r)];
            const size_t len = reelLen[static_cast<size_t>(r)];
            const double nextTap = tap[static_cast<size_t>((r + 1) % count)];
            const double prevTap = tap[static_cast<size_t>((r + count - 1) % count)];
            const double mixed = tap[static_cast<size_t>(r)] + nextTap * static_cast<double>(crosstalk) * 0.28;

            if (motorSpeed > 0.02 && !freeze)
            {
                const size_t wIdx = static_cast<size_t>(reelPos[static_cast<size_t>(r)]) % len;
                const double inInject = (overdub && r == activeReel) ? extMono * 0.75 : (extMono * 0.22);
                const double cascInject = (r > 0 ? prevTap * static_cast<double>(cascade) * 0.25 : 0.0);
                const double oxDecay = 1.0 - static_cast<double>(oxidize) * 0.00025;
                if (std::abs(inInject) > 0.0001 || std::abs(cascInject) > 0.0001 || oxidize > 0.02f)
                {
                    const double cur = static_cast<double>(reelBuf[static_cast<size_t>(r)][wIdx]);
                    const double fb = std::clamp(static_cast<double>(rs.feedback), 0.0, 0.985);
                    const double written = std::tanh(cur * (overdub && r == activeReel ? fb : oxDecay) + inInject + cascInject);
                    reelBuf[static_cast<size_t>(r)][wIdx] = std::isfinite(written) ? static_cast<float>(written) : 0.0f;
                }
            }

            const bool audible = (!rs.muted) && (!anySolo || rs.solo);
            const double g = audible ? static_cast<double>(rs.gain) * motorSpeed : 0.0;
            const double outS = mixed * g;
            const double pan = std::clamp(static_cast<double>(rs.pan), -1.0, 1.0);
            sumL += outS * std::cos((pan + 1.0) * 0.25 * 3.14159265) * 0.62;
            sumR += outS * std::sin((pan + 1.0) * 0.25 * 3.14159265) * 0.62;
            blockLevels[static_cast<size_t>(r)] = std::max(blockLevels[static_cast<size_t>(r)], static_cast<float>(std::abs(outS)));
        }

        // === 4 SIMULTANEOUS STACKABLE DREAMCORE FX LAYERS ===
        const double depth = static_cast<double>(layerDepth);
        double fxAddL = 0.0, fxAddR = 0.0;

        // Shared circular buffer for Reverse-Echo (Espelho) and Sub-Octave (Abismo)
        revBufL[revWritePos] = std::isfinite(sumL) ? static_cast<float>(sumL) : 0.0f;
        revBufR[revWritePos] = std::isfinite(sumR) ? static_cast<float>(sumR) : 0.0f;
        revWritePos = (revWritePos + 1) % kRevBufLen;

        // Layer 1: Espelho (Asynchronous Granular Reverse Echo)
        if (fxReverse && depth > 0.01)
        {
            revReadPos -= 1.0;
            if (revReadPos < 0.0) revReadPos += static_cast<double>(kRevBufLen);
            const size_t ri = static_cast<size_t>(revReadPos) % kRevBufLen;
            const double win = 0.5 - 0.5 * std::cos(kTwoPi * static_cast<double>(ri % 24000) / 24000.0);
            fxAddL += static_cast<double>(revBufR[ri]) * win * 0.55 * depth;
            fxAddR += static_cast<double>(revBufL[ri]) * win * 0.55 * depth;
        }

        // Layer 2: Abismo (Half-Speed Sub-Octave Shadow)
        if (fxSub && depth > 0.01)
        {
            subReadPos += 0.5;
            if (subReadPos >= static_cast<double>(kRevBufLen)) subReadPos -= static_cast<double>(kRevBufLen);
            const size_t s0 = static_cast<size_t>(subReadPos) % kRevBufLen;
            const size_t s1 = (s0 + 1) % kRevBufLen;
            const double fr = subReadPos - std::floor(subReadPos);
            const double rawSL = static_cast<double>(revBufL[s0]) * (1.0 - fr) + static_cast<double>(revBufL[s1]) * fr;
            const double rawSR = static_cast<double>(revBufR[s0]) * (1.0 - fr) + static_cast<double>(revBufR[s1]) * fr;
            subLpL += subLpCoeff * (rawSL - subLpL);
            subLpR += subLpCoeff * (rawSR - subLpR);
            fxAddL += subLpL * 0.62 * depth;
            fxAddR += subLpR * 0.62 * depth;
        }

        // Layer 3 & 4: Espectro (+8va Shimmer Halo) + Nébula (4-ch Modulated Liminal FDN Cavern)
        if ((fxShimmer || fxNebula) && depth > 0.01)
        {
            nebLfoPhase += kTwoPi * 0.28 / currentSampleRate;
            if (nebLfoPhase > kTwoPi) nebLfoPhase -= kTwoPi;

            const double monoIn = 0.5 * (sumL + sumR + fxAddL + fxAddR);
            const double octRaw = std::abs(monoIn);
            shimmerDc += 0.008 * (octRaw - shimmerDc);
            const double shimmerSig = fxShimmer ? (octRaw - shimmerDc) * 0.65 * depth : 0.0;

            std::array<double, kNebulaCh> fRead {};
            double fMean = 0.0;
            for (size_t c = 0; c < kNebulaCh; ++c)
            {
                const size_t len = nebLen[c];
                const double modOff = (std::sin(nebLfoPhase * (0.7 + 0.25 * static_cast<double>(c)) + static_cast<double>(c) * 1.4) + 1.0) * 3.5;
                const double rp = std::fmod(static_cast<double>(nebPos[c]) + static_cast<double>(len) - modOff, static_cast<double>(len));
                const size_t i0 = static_cast<size_t>(rp) % len;
                const size_t i1 = (i0 + 1) % len;
                const double fr = rp - std::floor(rp);
                const double raw = static_cast<double>(nebBuf[c][i0]) * (1.0 - fr) + static_cast<double>(nebBuf[c][i1]) * fr;
                nebLp[c] += nebLpCoeff * (raw - nebLp[c]);
                fRead[c] = nebLp[c];
                fMean += fRead[c];
            }
            fMean *= 0.5; // Householder 2/N for N=4

            const double nebFb = fxNebula ? (0.62 + depth * 0.28) : 0.55;
            double nebOutL = 0.0, nebOutR = 0.0;
            for (size_t c = 0; c < kNebulaCh; ++c)
            {
                const size_t len = nebLen[c];
                const double inj = (fxNebula ? monoIn * 0.36 : 0.0) + ((c & 1) ? shimmerSig : shimmerSig * 0.5);
                const double nextV = std::tanh(inj + (fRead[c] - fMean) * nebFb);
                nebBuf[c][nebPos[c]] = std::isfinite(nextV) ? static_cast<float>(nextV) : 0.0f;
                nebPos[c] = (nebPos[c] + 1) % len;
                if ((c & 1) == 0) nebOutL += fRead[c];
                else nebOutR += fRead[c];
            }
            fxAddL += nebOutL * 0.45 * depth;
            fxAddR += nebOutR * 0.45 * depth;
        }

        // Master Tone Filter (800Hz..16kHz) + Final Mix
        masterToneLpL += toneCoeff * ((sumL + fxAddL) - masterToneLpL);
        masterToneLpR += toneCoeff * ((sumR + fxAddR) - masterToneLpR);

        const double dryMix = 1.0 - static_cast<double>(wetMix);
        const double outL = std::tanh((extL * dryMix + masterToneLpL * static_cast<double>(wetMix)) * static_cast<double>(trimLin)) * 0.92;
        const double outR = std::tanh((extR * dryMix + masterToneLpR * static_cast<double>(wetMix)) * static_cast<double>(trimLin)) * 0.92;

        const float fL = std::isfinite(outL) ? static_cast<float>(outL) : 0.0f;
        const float fR = std::isfinite(outR) ? static_cast<float>(outR) : 0.0f;
        dstL[i] = fL;
        if (dstR != nullptr) dstR[i] = fR;
        blockOutPeak = std::max(blockOutPeak, std::max(std::abs(fL), std::abs(fR)));
    }

    atomicOutPeak.store(blockOutPeak * 0.35f + atomicOutPeak.load() * 0.65f);
    for (int r = 0; r < count; ++r)
    {
        const double ph = reelPos[static_cast<size_t>(r)] / static_cast<double>(std::max<size_t>(1, reelLen[static_cast<size_t>(r)]));
        atomicPhases[static_cast<size_t>(r)].store(static_cast<float>(std::clamp(ph, 0.0, 1.0)));
        const float prev = atomicLevels[static_cast<size_t>(r)].load();
        atomicLevels[static_cast<size_t>(r)].store(std::max(blockLevels[static_cast<size_t>(r)], prev * 0.85f));
    }
}

void SayrTapeAudioProcessor::setGlobalParam(const juce::String& paramId, double value)
{
    if (paramId == "overdub")   { std::lock_guard<std::mutex> l(stateMutex); overdub = value >= 0.5; return; }
    if (paramId == "freeze")    { std::lock_guard<std::mutex> l(stateMutex); freeze = value >= 0.5; return; }
    if (paramId == "ratioLock") { std::lock_guard<std::mutex> l(stateMutex); ratioLock = value >= 0.5; return; }
    if (paramId == "fxShimmer") { std::lock_guard<std::mutex> l(stateMutex); fxShimmer = value >= 0.5; return; }
    if (paramId == "fxSub")     { std::lock_guard<std::mutex> l(stateMutex); fxSub = value >= 0.5; return; }
    if (paramId == "fxReverse") { std::lock_guard<std::mutex> l(stateMutex); fxReverse = value >= 0.5; return; }
    if (paramId == "fxNebula")  { std::lock_guard<std::mutex> l(stateMutex); fxNebula = value >= 0.5; return; }

    if (auto* param = apvts.getParameter(paramId))
    {
        const float norm = param->convertTo0to1(static_cast<float>(value));
        param->beginChangeGesture();
        param->setValueNotifyingHost(std::clamp(norm, 0.0f, 1.0f));
        param->endChangeGesture();
    }
}

void SayrTapeAudioProcessor::setReelParam(int reelIdx, const juce::String& field, double value)
{
    std::lock_guard<std::mutex> lock(stateMutex);
    if (reelIdx < 0 || reelIdx >= static_cast<int>(kMaxReels))
        return;
    auto& r = reels[static_cast<size_t>(reelIdx)];

    if (field == "speed")
    {
        float s = std::clamp(static_cast<float>(value), -2.0f, 2.0f);
        r.speed = ratioLock ? snapRatioSpeed(s) : s;
    }
    else if (field == "lengthSec") r.lengthSec = std::clamp(static_cast<float>(value), 0.5f, 20.0f);
    else if (field == "gain")      r.gain = std::clamp(static_cast<float>(value), 0.0f, 1.2f);
    else if (field == "pan")       r.pan = std::clamp(static_cast<float>(value), -1.0f, 1.0f);
    else if (field == "feedback")  r.feedback = std::clamp(static_cast<float>(value), 0.0f, 0.98f);
    else if (field == "drift")     r.drift = std::clamp(static_cast<float>(value), 0.0f, 2.0f);
    else if (field == "loopStart") r.loopStart = std::clamp(static_cast<float>(value), 0.0f, std::max(0.0f, r.loopEnd - 0.08f));
    else if (field == "loopEnd")   r.loopEnd = std::clamp(static_cast<float>(value), std::min(1.0f, r.loopStart + 0.08f), 1.0f);
    else if (field == "muted")     r.muted = value >= 0.5;
    else if (field == "solo")      r.solo = value >= 0.5;
}

void SayrTapeAudioProcessor::setActiveCount(int count)
{
    std::lock_guard<std::mutex> lock(stateMutex);
    const int prev = activeCount;
    activeCount = std::clamp(count, 1, static_cast<int>(kMaxReels));
    if (activeReel >= activeCount) activeReel = activeCount - 1;
    static constexpr double kExtraNotes[8] = { 220.0, 329.63, 440.0, 293.66, 261.63, 392.0, 196.0, 523.25 };
    for (int i = prev; i < activeCount; ++i)
        synthesizeBufferIntoReel(i, reels[static_cast<size_t>(i)].lengthSec, kExtraNotes[i % 8], false);
}

void SayrTapeAudioProcessor::setActiveReel(int reelIdx)
{
    std::lock_guard<std::mutex> lock(stateMutex);
    activeReel = std::clamp(reelIdx, 0, std::max(0, activeCount - 1));
}

void SayrTapeAudioProcessor::setRunning(bool on)
{
    std::lock_guard<std::mutex> lock(stateMutex);
    running = on;
    motorTarget = on ? 1.0 : 0.0;
}

void SayrTapeAudioProcessor::triggerTapeStop()
{
    std::lock_guard<std::mutex> lock(stateMutex);
    running = false;
    motorTarget = 0.0;
}

void SayrTapeAudioProcessor::scrubReel(int reelIdx, double phase01)
{
    std::lock_guard<std::mutex> lock(stateMutex);
    if (reelIdx < 0 || reelIdx >= static_cast<int>(kMaxReels))
        return;
    const size_t len = std::clamp<size_t>(static_cast<size_t>(static_cast<double>(reels[static_cast<size_t>(reelIdx)].lengthSec) * currentSampleRate), 2048, maxReelSamples - 16);
    reelPos[static_cast<size_t>(reelIdx)] = std::clamp(phase01, 0.0, 0.999) * static_cast<double>(len);
}

void SayrTapeAudioProcessor::syncAllHeads()
{
    std::lock_guard<std::mutex> lock(stateMutex);
    for (size_t r = 0; r < kMaxReels; ++r)
        reelPos[r] = static_cast<double>(reels[r].loopStart) * static_cast<double>(reels[r].lengthSec) * currentSampleRate;
}

void SayrTapeAudioProcessor::spliceReel(int reelIdx)
{
    std::lock_guard<std::mutex> lock(stateMutex);
    if (reelIdx < 0 || reelIdx >= static_cast<int>(kMaxReels))
        return;
    auto& buf = reelBuf[static_cast<size_t>(reelIdx)];
    const size_t len = std::clamp<size_t>(static_cast<size_t>(static_cast<double>(reels[static_cast<size_t>(reelIdx)].lengthSec) * currentSampleRate), 2048, maxReelSamples - 16);
    constexpr int kChunks = 6;
    const size_t chunkLen = len / kChunks;
    if (chunkLen < 128) return;

    std::vector<float> tmp(len, 0.0f);
    std::array<int, kChunks> perm { 0, 1, 2, 3, 4, 5 };
    auto& rng = juce::Random::getSystemRandom();
    for (int i = kChunks - 1; i > 0; --i)
        std::swap(perm[static_cast<size_t>(i)], perm[static_cast<size_t>(rng.nextInt(i + 1))]);

    for (int c = 0; c < kChunks; ++c)
    {
        const size_t srcOff = static_cast<size_t>(perm[static_cast<size_t>(c)]) * chunkLen;
        const size_t dstOff = static_cast<size_t>(c) * chunkLen;
        const bool flip = rng.nextBool();
        for (size_t s = 0; s < chunkLen; ++s)
        {
            const size_t srcIdx = flip ? (srcOff + chunkLen - 1 - s) : (srcOff + s);
            float v = buf[srcIdx];
            if (s < 96) v *= static_cast<float>(s) / 96.0f;
            else if (s > chunkLen - 96) v *= static_cast<float>(chunkLen - s) / 96.0f;
            tmp[dstOff + s] = v;
        }
    }
    std::copy(tmp.begin(), tmp.end(), buf.begin());
}

void SayrTapeAudioProcessor::seedReel(int reelIdx)
{
    std::lock_guard<std::mutex> lock(stateMutex);
    if (reelIdx < 0 || reelIdx >= static_cast<int>(kMaxReels))
        return;
    static constexpr double kScaleNotes[7] = { 146.83, 164.81, 174.61, 220.0, 261.63, 293.66, 329.63 };
    const double note = kScaleNotes[juce::Random::getSystemRandom().nextInt(7)];
    synthesizeBufferIntoReel(reelIdx, reels[static_cast<size_t>(reelIdx)].lengthSec, note, true);
}

void SayrTapeAudioProcessor::clearReel(int reelIdx)
{
    std::lock_guard<std::mutex> lock(stateMutex);
    if (reelIdx < 0 || reelIdx >= static_cast<int>(kMaxReels))
        return;
    std::fill(reelBuf[static_cast<size_t>(reelIdx)].begin(), reelBuf[static_cast<size_t>(reelIdx)].end(), 0.0f);
}

void SayrTapeAudioProcessor::applyPrimeRatios(const juce::String& csv)
{
    std::lock_guard<std::mutex> lock(stateMutex);
    auto tokens = juce::StringArray::fromTokens(csv, ",", "");
    for (int i = 0; i < std::min<int>(tokens.size(), static_cast<int>(kMaxReels)); ++i)
        reels[static_cast<size_t>(i)].lengthSec = std::clamp(tokens[i].getFloatValue(), 0.5f, 20.0f);
}

void SayrTapeAudioProcessor::resetMix()
{
    std::lock_guard<std::mutex> lock(stateMutex);
    static constexpr float kPan[kMaxReels] = { -0.65f, -0.22f, 0.22f, 0.65f, -0.45f, 0.45f, -0.8f, 0.8f };
    for (size_t i = 0; i < kMaxReels; ++i)
    {
        reels[i].gain = 0.78f;
        reels[i].pan = kPan[i];
        reels[i].muted = false;
        reels[i].solo = false;
        reels[i].loopStart = 0.0f;
        reels[i].loopEnd = 1.0f;
    }
    freeze = false;
    overdub = false;
    layerCount = 1;
}

void SayrTapeAudioProcessor::applyDemoPreset(int presetIndex)
{
    if (presetIndex < 0 || presetIndex >= kNumDemoPresets)
        return;

    const auto& pr = kDemoPresets[presetIndex];
    setGlobalParam("saturation", pr.saturation);
    setGlobalParam("wear", pr.wear);
    setGlobalParam("crosstalk", pr.crosstalk);
    setGlobalParam("dualHeadOffset", pr.dualHeadOffset);
    setGlobalParam("oxidize", pr.oxidize);
    setGlobalParam("cascade", pr.cascade);

    std::lock_guard<std::mutex> lock(stateMutex);
    currentPresetIndex = presetIndex;
    layerCount = 1;
    activeCount = std::max(4, activeCount);
    freeze = false;
    running = true;
    motorTarget = 1.0;

    for (int r = 0; r < 4; ++r)
    {
        reels[static_cast<size_t>(r)].lengthSec = pr.reels[r].lengthSec;
        reels[static_cast<size_t>(r)].speed = pr.reels[r].speed;
        reels[static_cast<size_t>(r)].feedback = pr.reels[r].feedback;
        reels[static_cast<size_t>(r)].gain = pr.reels[r].gain;
        reels[static_cast<size_t>(r)].drift = pr.reels[r].drift;
        reels[static_cast<size_t>(r)].pan = pr.reels[r].pan;
        reels[static_cast<size_t>(r)].loopStart = 0.0f;
        reels[static_cast<size_t>(r)].loopEnd = 1.0f;
        reels[static_cast<size_t>(r)].muted = false;
        reels[static_cast<size_t>(r)].solo = false;
        synthesizeBufferIntoReel(r, pr.reels[r].lengthSec, pr.notes[r], false);
    }
}

void SayrTapeAudioProcessor::stackDemoPreset(int presetIndex)
{
    if (presetIndex < 0 || presetIndex >= kNumDemoPresets)
        return;

    const auto& pr = kDemoPresets[presetIndex];
    // Blend global effects cumulatively (max/average so existing effects remain active!)
    setGlobalParam("crosstalk", std::min(1.0, static_cast<double>(apvts.getRawParameterValue("crosstalk")->load()) + pr.crosstalk * 0.45));
    setGlobalParam("dualHeadOffset", std::max(static_cast<double>(apvts.getRawParameterValue("dualHeadOffset")->load()), static_cast<double>(pr.dualHeadOffset)));
    setGlobalParam("cascade", std::max(static_cast<double>(apvts.getRawParameterValue("cascade")->load()), static_cast<double>(pr.cascade)));

    std::lock_guard<std::mutex> lock(stateMutex);
    currentPresetIndex = presetIndex;
    ++layerCount;
    running = true;
    motorTarget = 1.0;

    // If we have room for more orbits (< 8), expand orbits and place new layer there; otherwise blend additively into existing orbits!
    if (activeCount < static_cast<int>(kMaxReels))
    {
        const int startOrb = activeCount;
        activeCount = std::min<int>(static_cast<int>(kMaxReels), activeCount + 2);
        for (int idx = startOrb; idx < activeCount; ++idx)
        {
            const int src = (idx - startOrb) % 4;
            reels[static_cast<size_t>(idx)].lengthSec = pr.reels[src].lengthSec;
            reels[static_cast<size_t>(idx)].speed = pr.reels[src].speed;
            reels[static_cast<size_t>(idx)].feedback = pr.reels[src].feedback;
            reels[static_cast<size_t>(idx)].gain = pr.reels[src].gain * 0.85f;
            reels[static_cast<size_t>(idx)].drift = pr.reels[src].drift;
            reels[static_cast<size_t>(idx)].pan = (idx % 2 == 0) ? -0.55f : 0.55f;
            reels[static_cast<size_t>(idx)].muted = false;
            synthesizeBufferIntoReel(idx, pr.reels[src].lengthSec, pr.notes[src], false);
        }
    }
    else
    {
        for (int r = 0; r < 4; ++r)
            synthesizeBufferIntoReel((r + layerCount) % static_cast<int>(kMaxReels), reels[static_cast<size_t>((r + layerCount) % kMaxReels)].lengthSec, pr.notes[r], true);
    }
}

juce::String SayrTapeAudioProcessor::importAudioFileToReel(int reelIdx, const juce::File& file)
{
    if (reelIdx < 0 || reelIdx >= static_cast<int>(kMaxReels))
        return "Rolo invalido";

    juce::AudioFormatManager fm;
    fm.registerBasicFormats();
    std::unique_ptr<juce::AudioFormatReader> reader(fm.createReaderFor(file));
    if (!reader)
        return "Formato de audio nao suportado";

    const int maxToRead = static_cast<int>(std::min<int64_t>(reader->lengthInSamples, static_cast<int64_t>(maxReelSamples - 16)));
    if (maxToRead < 512)
        return "Arquivo de audio muito curto";

    juce::AudioBuffer<float> tmp(static_cast<int>(reader->numChannels), maxToRead);
    reader->read(&tmp, 0, maxToRead, 0, true, true);

    std::lock_guard<std::mutex> lock(stateMutex);
    auto& dst = reelBuf[static_cast<size_t>(reelIdx)];
    std::fill(dst.begin(), dst.end(), 0.0f);
    for (int i = 0; i < maxToRead; ++i)
    {
        float m = tmp.getSample(0, i);
        if (tmp.getNumChannels() > 1) m = 0.5f * (m + tmp.getSample(1, i));
        dst[static_cast<size_t>(i)] = m;
    }
    reels[static_cast<size_t>(reelIdx)].lengthSec = std::clamp(static_cast<float>(maxToRead) / static_cast<float>(currentSampleRate), 0.5f, 20.0f);
    reelPos[static_cast<size_t>(reelIdx)] = 0.0;
    return "Carregado em R" + juce::String(reelIdx + 1) + ": " + file.getFileName();
}

juce::String SayrTapeAudioProcessor::exportBounceWavToFile(const juce::File& targetFile, int seconds)
{
    const int sr = static_cast<int>(currentSampleRate > 8000.0 ? currentSampleRate : 48000.0);
    const int total = sr * std::clamp(seconds, 4, 20);
    juce::AudioBuffer<float> outBuf(2, total);
    outBuf.clear();

    {
        std::lock_guard<std::mutex> lock(stateMutex);
        const int count = std::clamp(activeCount, 1, static_cast<int>(kMaxReels));
        float peak = 0.001f;
        for (int i = 0; i < total; ++i)
        {
            double l = 0.0, rr = 0.0;
            for (int r = 0; r < count; ++r)
            {
                const auto& rs = reels[static_cast<size_t>(r)];
                if (rs.muted) continue;
                const size_t len = std::clamp<size_t>(static_cast<size_t>(static_cast<double>(rs.lengthSec) * static_cast<double>(sr)), 2048, maxReelSamples - 16);
                const double pos = std::fmod(static_cast<double>(i) * std::abs(static_cast<double>(rs.speed)), static_cast<double>(len));
                const double s = readHermite(reelBuf[static_cast<size_t>(r)], rs.speed < 0 ? (static_cast<double>(len) - pos) : pos, len) * rs.gain;
                const double pan = std::clamp(static_cast<double>(rs.pan), -1.0, 1.0);
                l += s * std::cos((pan + 1.0) * 0.25 * 3.14159265) * 0.6;
                rr += s * std::sin((pan + 1.0) * 0.25 * 3.14159265) * 0.6;
            }
            outBuf.setSample(0, i, static_cast<float>(l));
            outBuf.setSample(1, i, static_cast<float>(rr));
            peak = std::max(peak, static_cast<float>(std::max(std::abs(l), std::abs(rr))));
        }
        if (peak > 0.01f)
            outBuf.applyGain(0.88f / peak);
    }

    if (targetFile.existsAsFile())
        targetFile.deleteFile();

    juce::WavAudioFormat wavFormat;
    if (auto stream = std::unique_ptr<juce::FileOutputStream>(targetFile.createOutputStream()))
    {
        if (auto writer = std::unique_ptr<juce::AudioFormatWriter>(
                wavFormat.createWriterFor(stream.get(), static_cast<double>(sr), 2, 24, {}, 0)))
        {
            stream.release();
            writer->writeFromAudioSampleBuffer(outBuf, 0, total);
            return "Bounce 24-bit salvo: " + targetFile.getFileName();
        }
    }
    return "Erro ao gravar arquivo WAV";
}

juce::var SayrTapeAudioProcessor::buildStateObject() const
{
    std::lock_guard<std::mutex> lock(stateMutex);
    auto* obj = new juce::DynamicObject();

    static const char* kIds[] = {
        "saturation", "wear", "crosstalk", "dualHeadOffset", "oxidize",
        "cascade", "layerDepth", "toneHz", "wetMix", "outputTrimDb", "bypass"
    };
    for (const char* id : kIds)
        if (auto* v = apvts.getRawParameterValue(id))
            obj->setProperty(id, static_cast<double>(v->load()));

    obj->setProperty("activeCount", activeCount);
    obj->setProperty("activeReel", activeReel);
    obj->setProperty("running", running);
    obj->setProperty("overdub", overdub);
    obj->setProperty("freeze", freeze);
    obj->setProperty("ratioLock", ratioLock);
    obj->setProperty("presetIndex", currentPresetIndex);
    obj->setProperty("layerCount", layerCount);
    obj->setProperty("fxShimmer", fxShimmer);
    obj->setProperty("fxSub", fxSub);
    obj->setProperty("fxReverse", fxReverse);
    obj->setProperty("fxNebula", fxNebula);

    juce::Array<juce::var> reelsArr;
    for (size_t i = 0; i < kMaxReels; ++i)
    {
        auto* r = new juce::DynamicObject();
        r->setProperty("lengthSec", static_cast<double>(reels[i].lengthSec));
        r->setProperty("speed", static_cast<double>(reels[i].speed));
        r->setProperty("feedback", static_cast<double>(reels[i].feedback));
        r->setProperty("gain", static_cast<double>(reels[i].gain));
        r->setProperty("drift", static_cast<double>(reels[i].drift));
        r->setProperty("pan", static_cast<double>(reels[i].pan));
        r->setProperty("loopStart", static_cast<double>(reels[i].loopStart));
        r->setProperty("loopEnd", static_cast<double>(reels[i].loopEnd));
        r->setProperty("muted", reels[i].muted);
        r->setProperty("solo", reels[i].solo);
        reelsArr.add(juce::var(r));
    }
    obj->setProperty("reels", reelsArr);

    juce::Array<juce::var> presetsArr;
    for (int i = 0; i < kNumDemoPresets; ++i)
        presetsArr.add(juce::String::fromUTF8(kDemoPresets[i].label));
    obj->setProperty("presets", presetsArr);

    return juce::var(obj);
}

SayrTapeAudioProcessor::Telemetry SayrTapeAudioProcessor::getTelemetry() const
{
    Telemetry t;
    t.outPeak = atomicOutPeak.load();
    t.running = running;
    for (size_t i = 0; i < kMaxReels; ++i)
    {
        t.phases[i] = atomicPhases[i].load();
        t.levels[i] = atomicLevels[i].load();
    }
    return t;
}

int SayrTapeAudioProcessor::getNumPrograms() { return kNumDemoPresets; }
int SayrTapeAudioProcessor::getCurrentProgram() { return currentPresetIndex; }
const juce::String SayrTapeAudioProcessor::getProgramName(int index)
{
    return (index >= 0 && index < kNumDemoPresets) ? juce::String::fromUTF8(kDemoPresets[index].label) : "Default";
}
void SayrTapeAudioProcessor::setCurrentProgram(int index) { applyDemoPreset(index); }

void SayrTapeAudioProcessor::getStateInformation(juce::MemoryBlock& destData)
{
    auto state = apvts.copyState();
    if (auto xml = state.createXml())
        copyXmlToBinary(*xml, destData);
}

void SayrTapeAudioProcessor::setStateInformation(const void* data, int sizeInBytes)
{
    if (auto xml = getXmlFromBinary(data, sizeInBytes))
    {
        if (xml->hasTagName(apvts.state.getType()))
        {
            apvts.replaceState(juce::ValueTree::fromXml(*xml));
            setGlobalParam("bypass", 0.0);
        }
    }
}

juce::AudioProcessorEditor* SayrTapeAudioProcessor::createEditor()
{
    return new SayrTapeAudioProcessorEditor(*this);
}

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter()
{
    return new SayrTapeAudioProcessor();
}
