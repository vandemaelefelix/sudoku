Pod::Spec.new do |s|
  s.name           = 'CameraZoomInfo'
  s.version        = '1.0.0'
  s.summary        = 'The zoom stops of a camera'
  s.description    = 'Reads the lens switch points and the native sensor crops that VisionCamera does not expose.'
  s.license        = 'MIT'
  s.author         = 'vandemaelefelix'
  s.homepage       = 'https://github.com/vandemaelefelix/sudoku'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/vandemaelefelix/sudoku.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
