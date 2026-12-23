// One C entry for iOS and WebAssembly, one JNI entry for Android.

#[no_mangle]
pub extern "C" fn tectonic_ping(n: u32) -> u32 {
    crate::ping(n)
}

#[cfg(target_os = "android")]
#[no_mangle]
pub extern "system" fn Java_expo_modules_tectonicgenerator_TectonicGeneratorModule_nativePing(
    _env: jni::JNIEnv,
    _this: jni::objects::JObject,
    n: jni::sys::jint,
) -> jni::sys::jint {
    crate::ping(n as u32) as jni::sys::jint
}
