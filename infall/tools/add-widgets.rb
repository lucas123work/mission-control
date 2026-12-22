# add-widgets.rb: adds the widget target to the Xcode project. Only needed if ios/ is ever made again: gem install xcodeproj && ruby tools/add-widgets.rb
require "xcodeproj"
root = File.expand_path("../ios/App", __dir__); pr = Xcodeproj::Project.open(File.join(root, "App.xcodeproj")); app = pr.targets.find { |t| t.name == "App" }
abort "The widget target is already there" if pr.targets.any? { |t| t.name == "InfallWidgets" }
id = app.build_configurations.first.build_settings["PRODUCT_BUNDLE_IDENTIFIER"]
ext = pr.new_target(:app_extension, "InfallWidgets", :ios, "17.0", nil, :swift)
ext.build_configurations.each { |c| c.build_settings.merge!("PRODUCT_BUNDLE_IDENTIFIER" => "#{id}.widgets", "INFOPLIST_FILE" => "Widgets/Info.plist", "CODE_SIGN_ENTITLEMENTS" => "Widgets/Widgets.entitlements", "CODE_SIGN_STYLE" => "Automatic", "SWIFT_VERSION" => "5.0", "TARGETED_DEVICE_FAMILY" => "1,2", "IPHONEOS_DEPLOYMENT_TARGET" => "17.0", "MARKETING_VERSION" => "1.0", "CURRENT_PROJECT_VERSION" => "1", "PRODUCT_NAME" => "$(TARGET_NAME)", "SKIP_INSTALL" => "YES", "GENERATE_INFOPLIST_FILE" => "NO", "ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME" => "", "ASSETCATALOG_COMPILER_WIDGET_BACKGROUND_COLOR_NAME" => "") }
app.build_configurations.each { |c| c.build_settings["CODE_SIGN_ENTITLEMENTS"] = "App/App.entitlements" }
ag = pr.main_group.find_subpath("App", false); wg = pr.main_group.new_group("Widgets", "Widgets"); sg = pr.main_group.new_group("Shared", "Shared")
shared = sg.new_reference("HQStore.swift"); app.add_file_references([shared]); ext.add_file_references([shared, wg.new_reference("HQWidgets.swift")])
app.add_file_references(%w[ViewController.swift HQWidgetPlugin.swift].map { |f| ag.new_reference(f) }); app.add_resources([ag.new_reference("PrivacyInfo.xcprivacy")]); ext.add_resources([wg.new_reference("PrivacyInfo.xcprivacy")])
wg.new_reference("Info.plist"); wg.new_reference("Widgets.entitlements"); ag.new_reference("App.entitlements")
app.add_dependency(ext); emb = app.new_copy_files_build_phase("Embed Foundation Extensions"); emb.symbol_dst_subfolder_spec = :plug_ins; f = emb.add_file_reference(ext.product_reference); f.settings = { "ATTRIBUTES" => ["RemoveHeadersOnCopy"] }
pr.save; puts "Added InfallWidgets"
