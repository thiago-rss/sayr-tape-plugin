# Sayr Tape

Astrolábio onírico de fita magnética de 1 a 8 órbitas não-euclidianas da **Sayr Audio Labs**, construído em **C++20 / JUCE 8** nos formatos **Standalone (.app)**, **Audio Unit (AU)** e **VST3** para macOS (Apple Silicon).

## Visão Geral
- **1 a 8 Órbitas de Fita Independentes:** cada rolo possui duração própria, velocidade bidirecional (reverso ou avanço lento/rápido), sub-loop ajustável, mudo por duplo clique, scrub direto sobre as órbitas e mixer simultâneo.
- **12 Artefatos Oníricos + Camadas Empilháveis (`+ Camada` / `Empilhar`):** carregue uma cena completa ou empilhe múltiplos artefatos e receitas em novas órbitas (até 8 simultâneas) ou em mescla aditiva sem apagar as camadas anteriores.
- **Quatro Camadas FX Simultâneas:** **Espectro +8va** (halo espectral uma oitava acima), **Abismo -8va** (sombra sub-oitavada em meia velocidade), **Espelho Rev** (nuvem granular reversa) e **Nébula** (caverna modulada de 4 canais), todas operando em conjunto com controle de **Profundidade**.
- **Ferramentas de Manipulação de Fita:** **Overdub** ao vivo, **Splice**, **Tape Stop** com inércia magnética, **Sync**, **Cabeçote Duplo (Cânone)**, **Crosstalk** entre órbitas, **Importar Áudio** (WAV/AIFF/FLAC/MP3) e **Bounce WAV** em 24-bit.
- **Estética Liminal / Backrooms + Olho Metamórfico:** sala arquitetônica fosca inspirada nas *Backrooms (Level 0)* com portal central suspenso e um olho Dreamcore que acompanha o cabeçote ativo, pisca organicamente e alterna de forma pseudo-aleatória entre 8 formas internas reativas ao som.

## Instalação Rápida (macOS Apple Silicon)
1. Baixe `Sayr-Tape-v1.0.0-macOS-arm64.zip` na aba **Releases**.
2. Descompacte o arquivo e clique duas vezes em `Instalar-Sayr-Tape.command` (ou copie manualmente `Sayr Tape.component` para `~/Library/Audio/Plug-Ins/Components/` e `Sayr Tape.vst3` para `~/Library/Audio/Plug-Ins/VST3/`).
3. Abra `Sayr Tape.app` (Standalone) ou recarregue os plugins na sua DAW (Logic Pro, Ableton Live, Reaper, GarageBand).

## Compilação a partir do Código-Fonte
Requisitos: macOS 13+, Xcode Command Line Tools, CMake 3.22+ e JUCE 8.

```bash
git clone --depth 1 --branch 8.0.6 https://github.com/juce-framework/JUCE.git third_party/JUCE
cmake -B build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release --target SayrTape_Standalone SayrTape_AU SayrTape_VST3 -j 8
```

Os bundles compilados ficam em `build/SayrTape_artefacts/Release/`.

## Licença
MIT — consulte [LICENSE](LICENSE).
