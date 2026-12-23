#pragma once

#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_audio_formats/juce_audio_formats.h>
#include <array>
#include <atomic>
#include <mutex>
#include <vector>

class SayrTapeAudioProcessor : public juce::AudioProcessor
{
public:
    static constexpr size_t kMaxReels = 8;
    static constexpr size_t kNebulaCh = 4;
    static constexpr size_t kNebulaMaxLen = 4096;
    static constexpr size_t kRevBufLen = 48000; // ~1s reverse-echo grain buffer

    struct ReelState
    {
        float lengthSec = 3.1f;
        float speed = 1.0f;
        float feedback = 0.90f;
        float gain = 0.78f;
        float drift = 1.0f;
        float pan = 0.0f;
        float loopStart = 0.0f;
        float loopEnd = 1.0f;
        bool muted = false;
        bool solo = false;
    };

    SayrTapeAudioProcessor();
    ~SayrTapeAudioProcessor() override;

    void prepareToPlay(double sampleRate, int samplesPerBlock) override;
    void releaseResources() override;
    bool isBusesLayoutSupported(const BusesLayout& layouts) const override;
    void processBlock(juce::AudioBuffer<float>&, juce::MidiBuffer&) override;

    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override { return true; }

    const juce::String getName() const override { return JucePlugin_Name; }
    bool acceptsMidi() const override { return true; }
    bool producesMidi() const override { return false; }
    bool isMidiEffect() const override { return false; }
    double getTailLengthSeconds() const override { return 10.0; }

    int getNumPrograms() override;
    int getCurrentProgram() override;
    void setCurrentProgram(int index) override;
    const juce::String getProgramName(int index) override;
    void changeProgramName(int, const juce::String&) override {}

    void getStateInformation(juce::MemoryBlock& destData) override;
    void setStateInformation(const void* data, int sizeInBytes) override;

    juce::AudioProcessorValueTreeState& getAPVTS() { return apvts; }
    static juce::AudioProcessorValueTreeState::ParameterLayout createParameterLayout();

    // Native UI bridge methods
    void setGlobalParam(const juce::String& paramId, double value);
    void setReelParam(int reelIdx, const juce::String& field, double value);
    void setActiveCount(int count);
    void setActiveReel(int reelIdx);
    void setRunning(bool on);
    void triggerTapeStop();
    void scrubReel(int reelIdx, double phase01);
    void syncAllHeads();
    void spliceReel(int reelIdx);
    void seedReel(int reelIdx);
    void clearReel(int reelIdx);
    void applyPrimeRatios(const juce::String& csv);
    void resetMix();
    void applyDemoPreset(int presetIndex);
    void stackDemoPreset(int presetIndex); // Layers a preset on top without wiping existing orbits!
    juce::String importAudioFileToReel(int reelIdx, const juce::File& file);
    juce::String exportBounceWavToFile(const juce::File& targetFile, int seconds);
    juce::var buildStateObject() const;

    struct Telemetry
    {
        float outPeak = 0.0f;
        bool running = true;
        std::array<float, kMaxReels> phases {};
        std::array<float, kMaxReels> levels {};
    };
    Telemetry getTelemetry() const;

private:
    float nextWhiteNoise();
    double readHermite(const std::vector<float>& buf, double pos, size_t len) const;
    void synthesizeBufferIntoReel(int reelIdx, double lengthSec, double baseFreq, bool additiveBlend = false);

    juce::AudioProcessorValueTreeState apvts;
    double currentSampleRate = 48000.0;
    size_t maxReelSamples = 48000 * 20;

    mutable std::mutex stateMutex;
    std::array<ReelState, kMaxReels> reels;
    int activeCount = 4;
    int activeReel = 0;
    int currentPresetIndex = 0;
    int layerCount = 1;
    bool ratioLock = false;
    bool running = true;
    bool overdub = false;
    bool freeze = false;

    // 4 Simultaneous Stackable Dreamcore FX Layers
    bool fxShimmer = true;   // Espectro (+8va halo)
    bool fxSub     = false;  // Abismo (-8va sub-shadow)
    bool fxReverse = false;  // Espelho (granular reverse-echo)
    bool fxNebula  = true;   // Nébula (liminal modulated FDN cavern)

    double motorTarget = 1.0;
    double motorSpeed = 1.0;

    std::array<std::vector<float>, kMaxReels> reelBuf;
    std::array<double, kMaxReels> reelPos {};
    std::array<double, kMaxReels> reelLp {};
    std::array<double, kMaxReels> reelWowPhase {};
    std::array<double, kMaxReels> reelDropEnv {};
    double masterToneLpL = 0.0;
    double masterToneLpR = 0.0;
    uint32_t rngState = 0x5A177A9Eu;

    // Simultaneous FX Layer DSP states (zero heap allocation in processBlock)
    std::array<std::array<float, kNebulaMaxLen>, kNebulaCh> nebBuf {};
    std::array<size_t, kNebulaCh> nebLen { 1103, 1607, 2297, 3181 };
    std::array<size_t, kNebulaCh> nebPos {};
    std::array<double, kNebulaCh> nebLp {};
    double nebLfoPhase = 0.0;
    double shimmerDc = 0.0;

    std::array<float, kRevBufLen> revBufL {};
    std::array<float, kRevBufLen> revBufR {};
    size_t revWritePos = 0;
    double revReadPos = 0.0;
    double subReadPos = 0.0;
    double subLpL = 0.0;
    double subLpR = 0.0;

    std::atomic<float> atomicOutPeak { 0.0f };
    std::array<std::atomic<float>, kMaxReels> atomicPhases;
    std::array<std::atomic<float>, kMaxReels> atomicLevels;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(SayrTapeAudioProcessor)
};
