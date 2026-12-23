#!/usr/bin/env bash
# Prototype: cross-compiles SQLite's official ICU extension with zig.
# Usage: build.sh <target>. Run on Linux; needs zig (python -m ziglang), node, npm.
set -euo pipefail
cd "$(dirname "$0")"
BETTER_SQLITE3=11.8.1
ICU_URL=https://github.com/unicode-org/icu/releases/download/release-79.1/icu4c-79.1-sources.tgz
ICU_SHA512=9098adf9ba7fbe11d92963415cc80bf09de39ce1372414dbc2561e5f8ef57479a9fe4b6f7abc61911e4659e5953be987c459297d29e61b064d1931a16195a973
N=$1
case $N in
  linux-x64) T=x86_64-linux-gnu.2.28 X=so ;;
  linux-arm64) T=aarch64-linux-gnu.2.28 X=so ;;
  macos-x64) T=x86_64-macos.13.5 X=dylib ;;
  macos-arm64) T=aarch64-macos.13.5 X=dylib ;;
  win-x64) T=x86_64-windows-gnu X=dll ;;
  *) echo "unknown target $N" >&2; exit 1 ;;
esac
export ZIG="${ZIG:-python3 -m ziglang}"
mkdir -p work "out/$N"
if [ ! -d work/icu ]; then
  curl -sSfL -o work/icu.tgz "$ICU_URL"
  echo "$ICU_SHA512  work/icu.tgz" | sha512sum -c
  tar xzf work/icu.tgz -C work
fi
# better-sqlite3 ships the SQLite amalgamation, which contains ext/icu/icu.c.
if [ ! -f work/icu.c ]; then
  (cd work && npm pack --silent "better-sqlite3@$BETTER_SQLITE3" >/dev/null && tar xzf better-sqlite3-*.tgz)
  D=work/package/deps/sqlite3
  sed -n '/Begin file icu\.c /,/End of icu\.c /p' $D/sqlite3.c > work/icu.c
  cp $D/sqlite3.h $D/sqlite3ext.h work/
fi
S=work/icu/source
if [ "$N" = win-x64 ]; then
  # Windows 10 1903 and later ship ICU as icu.dll, with unversioned symbols.
  $ZIG dlltool -m i386:x86-64 -d icu.def -l work/icu.lib
  $ZIG cc -target $T -shared -O2 -s -DU_DISABLE_RENAMING=1 -Iwork -I$S/common -I$S/i18n ext.c work/icu.lib -o out/$N/sqlite_icu.dll
  exit
fi
# Keep only the collation data (4 MB of 33 MB).
node dat.cjs $S/data/in/icudt79l.dat work/icudt.dat '^(coll/.*|pool\.res|icuver\.res|icustd\.res|keyTypeData\.res|supplementalData\.res|metadata\.res)$'
export O=work/obj-$N
mkdir -p "$O"
export CF="-target $T -O2 -fvisibility=hidden -ffunction-sections -fdata-sections -DU_STATIC_IMPLEMENTATION -DU_COMMON_IMPLEMENTATION -DU_I18N_IMPLEMENTATION -DU_ATTRIBUTE_DEPRECATED= -DUCONFIG_NO_SERVICE=1 -I$S/common -Iwork -Istub -I$S/i18n -w"
ls $S/common/*.cpp $S/i18n/*.cpp | xargs -P "$(nproc)" -I{} sh -c '$ZIG c++ $CF -std=c++17 -fno-exceptions -c {} -o $O/$(basename {} .cpp).o'
if [ $X = dylib ]; then SEC='.section __TEXT,__const' SY=_icudt79_dat; else SEC='.section .rodata' SY=icudt79_dat; fi
printf '%s\n.balign 16\n.globl %s\n%s:\n.incbin "work/icudt.dat"\n' "$SEC" $SY $SY > $O/data.S
$ZIG cc -target $T -c $O/data.S -o $O/data.o
$ZIG cc $CF '-DSQLITE_API=__attribute__((visibility("default")))' -c ext.c -o $O/ext.o
$ZIG c++ -target $T -shared -s -Wl,--gc-sections $O/*.o -o out/$N/sqlite_icu.$X
ls -la "out/$N"
