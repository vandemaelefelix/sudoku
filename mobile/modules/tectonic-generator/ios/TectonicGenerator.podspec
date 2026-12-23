Pod::Spec.new do |s|
  s.name           = 'TectonicGenerator'
  s.version        = '1.0.0'
  s.summary        = 'Generates Tectonic puzzles'
  s.description    = 'Links the Rust crate shared/tectonic-generator. Run just build-generator-ios before pod install.'
  s.license        = 'MIT'
  s.author         = 'vandemaelefelix'
  s.homepage       = 'https://github.com/vandemaelefelix/sudoku'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/vandemaelefelix/sudoku.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '*.{h,swift}'
  s.public_header_files = 'tectonic_generator.h'
  s.vendored_frameworks = 'TectonicGeneratorCore.xcframework'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
