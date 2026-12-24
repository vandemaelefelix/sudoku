//! One C entry for iOS and WebAssembly, one JNI entry for Android.

use std::ffi::{c_char, CString};

use crate::{generate, to_json, Level, Request};

/// `None` for bad input, when no layout is found and after a panic, so that the panic does not cross the interface.
fn json(seed: u32, rows: u32, cols: u32, level: u32, max_region_size: u32) -> Option<String> {
    let level = *[Level::Easy, Level::Medium, Level::Hard, Level::Expert].get(level as usize)?;
    let request = Request { seed, rows, cols, level, max_region_size };
    std::panic::catch_unwind(|| generate(request).map(|puzzle| to_json(&puzzle))).ok().flatten()
}

/// The puzzle as a JSON C string, or null. `level` is 0 to 3. The caller gives a string back to `tectonic_free`.
#[no_mangle]
pub extern "C" fn tectonic_generate(seed: u32, rows: u32, cols: u32, level: u32, max_region_size: u32) -> *mut c_char {
    json(seed, rows, cols, level, max_region_size)
        .and_then(|text| CString::new(text).ok())
        .map_or(std::ptr::null_mut(), CString::into_raw)
}

/// # Safety
/// `text` is null, or a string of `tectonic_generate` that was not freed before.
#[no_mangle]
pub unsafe extern "C" fn tectonic_free(text: *mut c_char) {
    if !text.is_null() {
        drop(CString::from_raw(text));
    }
}

/// A negative number becomes a very large one, so the generator refuses it.
#[cfg(target_os = "android")]
#[no_mangle]
pub extern "system" fn Java_expo_modules_tectonicgenerator_TectonicGeneratorModule_nativeGenerate(
    env: jni::JNIEnv,
    _this: jni::objects::JObject,
    seed: jni::sys::jint,
    rows: jni::sys::jint,
    cols: jni::sys::jint,
    level: jni::sys::jint,
    max_region_size: jni::sys::jint,
) -> jni::sys::jstring {
    json(seed as u32, rows as u32, cols as u32, level as u32, max_region_size as u32)
        .and_then(|text| env.new_string(text).ok())
        .map_or(std::ptr::null_mut(), |text| text.into_raw())
}
