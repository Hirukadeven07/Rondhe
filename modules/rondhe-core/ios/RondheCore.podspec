# Native side of the Rondhe Rust core for iOS. The static library is built
# from rust/ by a script phase on every build (cargo skips the work when
# nothing changed), so no binaries are committed. Needs rustup and the iOS
# Rust targets: see rust/scripts/build-ios.sh.

rust_dir = File.expand_path('../../../rust', __dir__)

Pod::Spec.new do |s|
  s.name           = 'RondheCore'
  s.version        = '0.1.0'
  s.summary        = 'Native bridge to the Rondhe Rust core'
  s.description    = 'Calls rust/rondhe-ffi through its C ABI from an Expo module.'
  s.license        = 'UNLICENSED'
  s.author         = 'Rondhe'
  s.homepage       = 'https://github.com/Hirukadeven07/Rondhe'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.swift'

  lib_dir = '${PODS_CONFIGURATION_BUILD_DIR}/RondheCoreRust'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    # Where `import RondheFFI` finds module.modulemap and the header.
    'SWIFT_INCLUDE_PATHS' => "\"#{rust_dir}/rondhe-ffi/include\"",
    # The script phase reads the whole Rust workspace, which Xcode's
    # script sandbox would block.
    'ENABLE_USER_SCRIPT_SANDBOXING' => 'NO',
  }
  # The app target does the final link, so it needs the library too. Its
  # generated ExpoModulesProvider.swift imports RondheCore, whose Swift
  # module depends on RondheFFI, so it needs the module map as well.
  s.user_target_xcconfig = {
    'SWIFT_INCLUDE_PATHS' => "$(inherited) \"#{rust_dir}/rondhe-ffi/include\"",
    'LIBRARY_SEARCH_PATHS' => "$(inherited) \"#{lib_dir}\"",
    'OTHER_LDFLAGS' => '$(inherited) -lrondhe_ffi',
  }

  s.script_phase = {
    :name => 'Build Rust core (librondhe_ffi.a)',
    :execution_position => :before_compile,
    :output_files => ["#{lib_dir}/librondhe_ffi.a"],
    :script => <<~SCRIPT
      set -euo pipefail
      export PATH="$HOME/.cargo/bin:$PATH"
      RUST_DIR="#{rust_dir}"
      OUT_DIR="#{lib_dir}"
      exec bash "$RUST_DIR/scripts/build-ios-xcode.sh" "$OUT_DIR"
    SCRIPT
  }
end
