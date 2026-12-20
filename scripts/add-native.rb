# Adds the Swift files to the Xcode project.
require 'xcodeproj'
project = Xcodeproj::Project.open('ios/App/App.xcodeproj')
target = project.targets.find { |t| t.name == 'App' }
group = project.main_group.children.find { |g| g.respond_to?(:path) && g.path == 'App' } || project.main_group['App']
Dir['native/*.swift'].map { |f| File.basename(f) }.sort.each do |f|
  next if group.files.any? { |r| r.path == f }
  target.source_build_phase.add_file_reference(group.new_reference(f))
end
target.build_configurations.each { |c| c.build_settings['TARGETED_DEVICE_FAMILY'] = '1' }
project.save
puts 'native files added'
