#!/bin/sh
# Run from apps/mobile. This helper only talks to the local VIGIA simulator.
set -eu
sim=${1:-booted}
folder=$(xcrun simctl get_app_container "$sim" com.carscan.vigia data)
case "$folder" in */Containers/Data/Application/*) ;; *) exit 2 ;; esac
base="$folder/Library/Caches/VigiaBLE"
mkdir -p "$base"
chmod 700 "$base"
app="$PWD/ios/DerivedData/VIGIA BLE.app"
mkdir -p "$app/Contents/MacOS"
cp scripts/obd-mac/Info.plist "$app/Contents/Info.plist"
swiftc -swift-version 5 scripts/obd-mac/main.swift -o "$app/Contents/MacOS/VigiaBLE"
codesign --force --sign - --identifier com.carscan.vigia.blehost "$app"
open -n "$app" --args "$base"
echo 'VIGIA BLE · confira a permissão de Bluetooth no Mac.'
