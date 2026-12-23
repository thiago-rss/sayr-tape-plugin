#pragma once

#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_gui_extra/juce_gui_extra.h>
#include "PluginProcessor.h"
#include <memory>
#include <optional>

class SayrTapeAudioProcessorEditor : public juce::AudioProcessorEditor,
                                     private juce::Timer
{
public:
    explicit SayrTapeAudioProcessorEditor(SayrTapeAudioProcessor&);
    ~SayrTapeAudioProcessorEditor() override;

    void paint(juce::Graphics&) override;
    void resized() override;
    void pushStateToUI();

private:
    void timerCallback() override;
    std::optional<juce::WebBrowserComponent::Resource> getResource(const juce::String& url);

    SayrTapeAudioProcessor& processorRef;
    std::unique_ptr<juce::WebBrowserComponent> webView;
    std::unique_ptr<juce::FileChooser> fileChooser;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(SayrTapeAudioProcessorEditor)
};
