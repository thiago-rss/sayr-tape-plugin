#include "PluginEditor.h"
#include "BinaryData.h"

namespace
{
juce::String getMimeTypeForPath(const juce::String& path)
{
    if (path.endsWithIgnoreCase(".html")) return "text/html; charset=utf-8";
    if (path.endsWithIgnoreCase(".css"))  return "text/css; charset=utf-8";
    if (path.endsWithIgnoreCase(".js"))   return "application/javascript; charset=utf-8";
    if (path.endsWithIgnoreCase(".svg"))  return "image/svg+xml";
    if (path.endsWithIgnoreCase(".png"))  return "image/png";
    if (path.endsWithIgnoreCase(".json")) return "application/json";
    return "application/octet-stream";
}
} // namespace

SayrTapeAudioProcessorEditor::SayrTapeAudioProcessorEditor(SayrTapeAudioProcessor& p)
    : AudioProcessorEditor(&p), processorRef(p)
{
    auto options = juce::WebBrowserComponent::Options{}
        .withNativeIntegrationEnabled()
        .withResourceProvider(
            [this](const juce::String& url) { return getResource(url); },
            juce::URL { "https://sayrtape.local/" }.getOrigin())
        .withNativeFunction("getState", [this](const juce::Array<juce::var>&, auto complete) {
            complete(processorRef.buildStateObject());
        })
        .withNativeFunction("setGlobalParam", [this](const juce::Array<juce::var>& args, auto complete) {
            if (args.size() >= 2)
                processorRef.setGlobalParam(args[0].toString(), static_cast<double>(args[1]));
            complete(true);
        })
        .withNativeFunction("setReelParam", [this](const juce::Array<juce::var>& args, auto complete) {
            if (args.size() >= 3)
                processorRef.setReelParam(static_cast<int>(args[0]), args[1].toString(), static_cast<double>(args[2]));
            complete(processorRef.buildStateObject());
        })
        .withNativeFunction("setActiveCount", [this](const juce::Array<juce::var>& args, auto complete) {
            if (args.size() >= 1) processorRef.setActiveCount(static_cast<int>(args[0]));
            complete(processorRef.buildStateObject());
        })
        .withNativeFunction("setActiveReel", [this](const juce::Array<juce::var>& args, auto complete) {
            if (args.size() >= 1) processorRef.setActiveReel(static_cast<int>(args[0]));
            complete(processorRef.buildStateObject());
        })
        .withNativeFunction("setRunning", [this](const juce::Array<juce::var>& args, auto complete) {
            if (args.size() >= 1) processorRef.setRunning(static_cast<bool>(args[0]));
            complete(processorRef.buildStateObject());
        })
        .withNativeFunction("tapeStop", [this](const juce::Array<juce::var>&, auto complete) {
            processorRef.triggerTapeStop();
            complete(processorRef.buildStateObject());
        })
        .withNativeFunction("scrubReel", [this](const juce::Array<juce::var>& args, auto complete) {
            if (args.size() >= 2)
                processorRef.scrubReel(static_cast<int>(args[0]), static_cast<double>(args[1]));
            complete(true);
        })
        .withNativeFunction("syncHeads", [this](const juce::Array<juce::var>&, auto complete) {
            processorRef.syncAllHeads();
            complete(true);
        })
        .withNativeFunction("spliceReel", [this](const juce::Array<juce::var>& args, auto complete) {
            const int r = args.size() >= 1 ? static_cast<int>(args[0]) : 0;
            processorRef.spliceReel(r);
            complete(true);
        })
        .withNativeFunction("seedReel", [this](const juce::Array<juce::var>& args, auto complete) {
            const int r = args.size() >= 1 ? static_cast<int>(args[0]) : 0;
            processorRef.seedReel(r);
            complete(true);
        })
        .withNativeFunction("clearReel", [this](const juce::Array<juce::var>& args, auto complete) {
            const int r = args.size() >= 1 ? static_cast<int>(args[0]) : 0;
            processorRef.clearReel(r);
            complete(true);
        })
        .withNativeFunction("applyPrimeRatios", [this](const juce::Array<juce::var>& args, auto complete) {
            if (args.size() >= 1) processorRef.applyPrimeRatios(args[0].toString());
            complete(processorRef.buildStateObject());
        })
        .withNativeFunction("resetMix", [this](const juce::Array<juce::var>&, auto complete) {
            processorRef.resetMix();
            complete(processorRef.buildStateObject());
        })
        .withNativeFunction("applyPreset", [this](const juce::Array<juce::var>& args, auto complete) {
            if (args.size() >= 1) processorRef.applyDemoPreset(static_cast<int>(args[0]));
            complete(processorRef.buildStateObject());
        })
        .withNativeFunction("stackPreset", [this](const juce::Array<juce::var>& args, auto complete) {
            if (args.size() >= 1) processorRef.stackDemoPreset(static_cast<int>(args[0]));
            complete(processorRef.buildStateObject());
        })
        .withNativeFunction("importAudio", [this](const juce::Array<juce::var>& args, auto complete) {
            const int targetReel = args.size() >= 1 ? static_cast<int>(args[0]) : 0;
            fileChooser = std::make_unique<juce::FileChooser>(
                "Importar Audio para R" + juce::String(targetReel + 1) + " (.wav, .aiff, .mp3)",
                juce::File::getSpecialLocation(juce::File::userDesktopDirectory),
                "*.wav;*.aif;*.aiff;*.mp3;*.flac");
            fileChooser->launchAsync(juce::FileBrowserComponent::openMode | juce::FileBrowserComponent::canSelectFiles,
                [this, targetReel](const juce::FileChooser& fc) {
                    const auto file = fc.getResult();
                    if (file != juce::File{})
                    {
                        const auto msg = processorRef.importAudioFileToReel(targetReel, file);
                        if (webView != nullptr)
                        {
                            webView->emitEventIfBrowserIsVisible("sayrState", processorRef.buildStateObject());
                            webView->emitEventIfBrowserIsVisible("sayrNotice", juce::var(msg));
                        }
                    }
                });
            complete("Selecione um arquivo de audio");
        })
        .withNativeFunction("exportBounce", [this](const juce::Array<juce::var>& args, auto complete) {
            const int secs = args.size() >= 1 ? static_cast<int>(args[0]) : 10;
            fileChooser = std::make_unique<juce::FileChooser>(
                "Exportar Bounce Estereo (.wav 24-bit)",
                juce::File::getSpecialLocation(juce::File::userDesktopDirectory).getChildFile("sayr-tape-bounce.wav"),
                "*.wav");
            fileChooser->launchAsync(juce::FileBrowserComponent::saveMode | juce::FileBrowserComponent::canSelectFiles,
                [this, secs](const juce::FileChooser& fc) {
                    const auto file = fc.getResult();
                    if (file != juce::File{})
                    {
                        const auto msg = processorRef.exportBounceWavToFile(file, secs);
                        if (webView != nullptr)
                            webView->emitEventIfBrowserIsVisible("sayrNotice", juce::var(msg));
                    }
                });
            complete("Selecione o destino do WAV");
        });

    webView = std::make_unique<juce::WebBrowserComponent>(options);
    addAndMakeVisible(*webView);
    webView->goToURL(juce::WebBrowserComponent::getResourceProviderRoot());

    setResizable(true, true);
    setResizeLimits(1020, 680, 2200, 1400);
    setSize(1280, 800);

    startTimerHz(30);
}

SayrTapeAudioProcessorEditor::~SayrTapeAudioProcessorEditor()
{
    stopTimer();
}

void SayrTapeAudioProcessorEditor::paint(juce::Graphics& g)
{
    g.fillAll(juce::Colour::fromRGB(17, 15, 13));
}

void SayrTapeAudioProcessorEditor::resized()
{
    if (webView != nullptr)
        webView->setBounds(getLocalBounds());
}

void SayrTapeAudioProcessorEditor::pushStateToUI()
{
    if (webView != nullptr)
        webView->emitEventIfBrowserIsVisible("sayrState", processorRef.buildStateObject());
}

void SayrTapeAudioProcessorEditor::timerCallback()
{
    if (webView == nullptr)
        return;

    const auto tel = processorRef.getTelemetry();
    auto* obj = new juce::DynamicObject();
    obj->setProperty("outPeak", static_cast<double>(tel.outPeak));
    obj->setProperty("running", tel.running);

    juce::Array<juce::var> phasesArr, levelsArr;
    for (float p : tel.phases) phasesArr.add(static_cast<double>(p));
    for (float l : tel.levels) levelsArr.add(static_cast<double>(l));

    obj->setProperty("phases", phasesArr);
    obj->setProperty("levels", levelsArr);

    webView->emitEventIfBrowserIsVisible("sayrTelemetry", juce::var(obj));
}

std::optional<juce::WebBrowserComponent::Resource> SayrTapeAudioProcessorEditor::getResource(const juce::String& url)
{
    juce::String path = url;
    if (path == "/" || path.isEmpty())
        path = "/index.html";
    if (path.startsWith("/"))
        path = path.substring(1);

    const char* data = nullptr;
    int size = 0;

    if (path == "index.html")             { data = SayrTapeUI::index_html; size = SayrTapeUI::index_htmlSize; }
    else if (path == "styles.css")        { data = SayrTapeUI::styles_css; size = SayrTapeUI::styles_cssSize; }
    else if (path == "sayr-tape-canvas.js") { data = SayrTapeUI::sayrtapecanvas_js; size = SayrTapeUI::sayrtapecanvas_jsSize; }
    else if (path == "app.js")            { data = SayrTapeUI::app_js; size = SayrTapeUI::app_jsSize; }

    if (data != nullptr && size > 0)
    {
        std::vector<std::byte> bytes(static_cast<size_t>(size));
        std::memcpy(bytes.data(), data, static_cast<size_t>(size));
        return juce::WebBrowserComponent::Resource { std::move(bytes), getMimeTypeForPath(path) };
    }

    return std::nullopt;
}
