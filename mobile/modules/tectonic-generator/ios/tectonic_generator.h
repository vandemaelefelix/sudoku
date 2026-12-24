#pragma once

#include <stdint.h>

// The C entries of shared/tectonic-generator/src/ffi.rs.
char *tectonic_generate(uint32_t seed, uint32_t rows, uint32_t cols, uint32_t level, uint32_t max_region_size);
void tectonic_free(char *text);
