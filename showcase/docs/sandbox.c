// Loaded into the demo's app before it starts: the app shuts itself in the sandbox herdr-doc-shots gives it. Set from
// outside, a sandbox would keep `open -g` from starting the app, behind the other windows.
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

// What sandbox-exec calls; in libSystem, in no header.
int sandbox_init_with_parameters(const char *profile, unsigned long long flags, const char *const parameters[], char **error);

__attribute__((constructor)) static void shut(void) {
    const char *parameters[] = {"DOWNLOADS", getenv("DEMO_DOWNLOADS"), NULL};
    char *error = NULL;
    if (sandbox_init_with_parameters(getenv("DEMO_SANDBOX"), 0, parameters, &error)) {
        fprintf(stderr, "demo sandbox: %s\n", error);
        _exit(1);
    }
    unsetenv("DYLD_INSERT_LIBRARIES"); // its children are inside already
    unsetenv("SSH_AUTH_SOCK");         // the person's, which macOS gives each app
}
