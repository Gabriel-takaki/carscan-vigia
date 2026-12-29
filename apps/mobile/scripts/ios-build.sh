#!/bin/sh
# Build the actual device target even on Macs without the simulator runtime.
set -eu
output="$PWD/ios/DerivedData"
xcodebuild -project ios/App/App.xcodeproj -target App -configuration Debug -sdk iphoneos \
  -clonedSourcePackagesDirPath "$output/SourcePackages" -parallelizeTargets \
  SYMROOT="$output/Products" OBJROOT="$output/Objects" \
  CODE_SIGNING_ALLOWED=NO ARCHS=arm64 build
app="$output/Products/Debug-iphoneos/App.app"
test -x "$app/App"
cmp dist/index.html "$app/public/index.html"
cmp ios/App/App/capacitor.config.json "$app/capacitor.config.json"
for resource in dist/assets/* dist/vigia.webp; do
  cmp "$resource" "$app/public/${resource#dist/}"
done
echo "Aplicativo ARM64 conferido, ainda sem assinatura: $app"
