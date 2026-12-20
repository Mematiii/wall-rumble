#!/bin/bash
# Runs after `npx cap add ios`: adds the native files, scenes (phone + projector), permissions and iPhone-only settings.
set -e
APPDIR=ios/App/App
PLIST=$APPDIR/Info.plist
cp native/*.swift $APPDIR/
gem list xcodeproj -i >/dev/null 2>&1 || gem install xcodeproj --no-document
ruby scripts/add-native.rb
sed -i '' 's/customClass="CAPBridgeViewController" customModule="Capacitor"/customClass="MainViewController" customModule="App" customModuleProvider="target"/' $APPDIR/Base.lproj/Main.storyboard
grep -q 'MainViewController' $APPDIR/Base.lproj/Main.storyboard || { echo "storyboard not updated"; exit 1; }

set_() { plutil -replace "$1" "$2" "$3" $PLIST; }
set_ CFBundleDisplayName -string "Wall Rumble"
set_ ITSAppUsesNonExemptEncryption -bool NO
set_ UISupportedInterfaceOrientations -json '["UIInterfaceOrientationPortrait","UIInterfaceOrientationLandscapeLeft","UIInterfaceOrientationLandscapeRight"]'
set_ UIStatusBarHidden -bool YES
set_ NSCameraUsageDescription -string "Take a photo of your wall to turn it into a fighting arena. The photo stays on this phone."
set_ NSLocalNetworkUsageDescription -string "Finds your friend's phone nearby so you can play together."
set_ NSBonjourServices -json '["_wallrumble._tcp","_wallrumble._udp"]'
set_ UIApplicationSceneManifest -json '{"UIApplicationSupportsMultipleScenes":true,"UISceneConfigurations":{"UIWindowSceneSessionRoleApplication":[{"UISceneConfigurationName":"Phone","UISceneDelegateClassName":"$(PRODUCT_MODULE_NAME).PhoneSceneDelegate","UISceneStoryboardFile":"Main"}],"UIWindowSceneSessionRoleExternalDisplayNonInteractive":[{"UISceneConfigurationName":"Projector","UISceneDelegateClassName":"$(PRODUCT_MODULE_NAME).ProjectorSceneDelegate"}]}}'
plutil -lint $PLIST
sed -i '' -E "s/platform :ios, '[0-9.]+'/platform :ios, '16.0'/" ios/App/Podfile
sed -i '' -E 's/IPHONEOS_DEPLOYMENT_TARGET = [0-9.]+;/IPHONEOS_DEPLOYMENT_TARGET = 16.0;/g' ios/App/App.xcodeproj/project.pbxproj
echo "ios setup done"
