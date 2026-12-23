#!/bin/bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
echo "=== Instalando Sayr Tape (AU + VST3 + Standalone) ==="

mkdir -p "$HOME/Library/Audio/Plug-Ins/Components"
mkdir -p "$HOME/Library/Audio/Plug-Ins/VST3"

killall "Sayr Tape" 2>/dev/null || true

rm -rf "$HOME/Library/Audio/Plug-Ins/Components/Sayr Tape.component"
rm -rf "$HOME/Library/Audio/Plug-Ins/VST3/Sayr Tape.vst3"

cp -R "$DIR/Sayr Tape.component" "$HOME/Library/Audio/Plug-Ins/Components/"
cp -R "$DIR/Sayr Tape.vst3" "$HOME/Library/Audio/Plug-Ins/VST3/"

xattr -dr com.apple.quarantine "$HOME/Library/Audio/Plug-Ins/Components/Sayr Tape.component" 2>/dev/null || true
xattr -dr com.apple.quarantine "$HOME/Library/Audio/Plug-Ins/VST3/Sayr Tape.vst3" 2>/dev/null || true
xattr -dr com.apple.quarantine "$DIR/Sayr Tape.app" 2>/dev/null || true

echo "Sayr Tape instalado com sucesso em ~/Library/Audio/Plug-Ins/."
echo "Abrindo Sayr Tape (Standalone)..."
open "$DIR/Sayr Tape.app"
