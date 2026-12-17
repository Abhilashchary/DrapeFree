"""Keep Studio model code offline in a disposable Linux process."""
import ctypes
import errno
import os
import sys


def isolate_inference():
    # Linux x86-64 is the supported target. Set the filter before importing
    # model libraries or reading any photos. New threads inherit it. The
    # worker returns the image via its existing one-way pipe.
    if sys.platform != "linux":
        raise RuntimeError("Studio needs Linux with libseccomp. The browser app works independently.")
    try:
        lib = ctypes.CDLL("libseccomp.so.2")
    except OSError as exc:
        raise RuntimeError("Studio needs libseccomp.so.2 to block network access.") from exc
    pointer, uint = ctypes.c_void_p, ctypes.c_uint32
    lib.seccomp_init.argtypes = [uint]
    lib.seccomp_init.restype = pointer
    lib.seccomp_syscall_resolve_name.argtypes = [ctypes.c_char_p]
    lib.seccomp_rule_add.argtypes = [pointer, uint, ctypes.c_int, uint]
    lib.seccomp_load.argtypes = [pointer]
    lib.seccomp_release.argtypes = [pointer]
    lib.seccomp_release.restype = None
    ctx = lib.seccomp_init(0x7FFF0000)  # SCMP_ACT_ALLOW
    if not ctx:
        raise RuntimeError("Could not initialize the offline inference filter.")
    try:
        deny = 0x00050000 | errno.EPERM  # SCMP_ACT_ERRNO
        for name in (b"socket", b"connect", b"bind", b"listen", b"accept", b"accept4",
                     b"sendto", b"sendmsg", b"sendmmsg", b"io_uring_setup"):
            nr = lib.seccomp_syscall_resolve_name(name)
            if nr < 0 or lib.seccomp_rule_add(ctx, deny, nr, 0):
                raise RuntimeError("Could not build the offline inference filter.")
        error = lib.seccomp_load(ctx)
        if error:
            raise RuntimeError(f"Cannot isolate inference. libseccomp returned {error}.")
    finally:
        lib.seccomp_release(ctx)
    os.environ.update(HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1", DO_NOT_TRACK="1")
