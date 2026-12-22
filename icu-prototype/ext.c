#include "sqlite3ext.h"
#include <assert.h>
#include <string.h>
typedef unsigned char u8;
#define ALWAYS(x) (x)
#define NEVER(x) (x)
#define SQLITE_PRIVATE static
#include <unicode/utypes.h>
#include <unicode/utf8.h>
#include "icu.c"
