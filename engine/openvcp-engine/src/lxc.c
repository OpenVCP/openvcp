// Keep liblxc's version-specific struct layout on the C side of the ABI.
#include <lxc/lxccontainer.h>
#include <errno.h>
#include <fcntl.h>
#include <stdio.h>
#include <unistd.h>

int openvcp_lxc_status(const char *name, char *buffer, size_t size) {
    struct lxc_container *container = lxc_container_new(name, "/var/lib/openvcp/lxc");
    if (!container)
        return -1;
    int result = -1;
    if (container->is_defined(container)) {
        const char *state = container->state(container);
        if (state) {
            int n = snprintf(buffer, size, "%s", state);
            if (n > 0 && (size_t)n < size)
                result = 0;
        }
    } else {
        result = 1;
    }
    lxc_container_put(container);
    return result;
}

int openvcp_lxc_init_pid(const char *name) {
    struct lxc_container *container = lxc_container_new(name, "/var/lib/openvcp/lxc");
    if (!container)
        return -1;
    int pid = -1;
    if (container->is_defined(container) && container->is_running(container))
        pid = (int)container->init_pid(container);
    lxc_container_put(container);
    return pid;
}

// Only called for definitions verified against the engine's isolated profile.
int openvcp_lxc_control(const char *name, int operation) {
    struct lxc_container *c = lxc_container_new(name, "/var/lib/openvcp/lxc");
    if (!c)
        return -1;
    int ok = 0;
    if (c->is_defined(c)) {
        switch (operation) {
        case 1:
            ok = !c->is_running(c) && c->want_daemonize(c, true)
                 && c->start(c, 0, NULL);
            break;
        case 2:
            ok = c->shutdown(c, 20);
            break;
        case 3:
            ok = c->stop(c);
            break;
        }
    }
    lxc_container_put(c);
    return ok ? 0 : -1;
}

/* Execute only the engine's fixed, read-only diagnostics.  The operation is
 * an enum from Rust; no user-provided program or shell reaches liblxc. */
int openvcp_lxc_exec(const char *name, int operation, int output_fd) {
    struct lxc_container *c = lxc_container_new(name, "/var/lib/openvcp/lxc");
    if (!c || !c->is_defined(c) || !c->is_running(c)) {
        if (c)
            lxc_container_put(c);
        return -1;
    }
    const char *program = "/bin/busybox";
    const char *argument = NULL;
    switch (operation) {
    case 1: argument = "hostname"; break;
    case 2: argument = "id"; break;
    case 3: argument = "uptime"; break;
    case 4: argument = "ps"; break;
    default:
        lxc_container_put(c);
        return -1;
    }
    const char *const command[] = {program, argument, NULL};
    lxc_attach_options_t options = LXC_ATTACH_OPTIONS_DEFAULT;
    options.attach_flags |= LXC_ATTACH_NO_NEW_PRIVS;
    options.env_policy = LXC_ATTACH_CLEAR_ENV;
    options.stdout_fd = output_fd;
    options.stderr_fd = output_fd;
    int input = open("/dev/null", O_RDONLY | O_CLOEXEC);
    if (input < 0) {
        lxc_container_put(c);
        return -1;
    }
    options.stdin_fd = input;
    int result = c->attach_run_wait(c, &options, program, command);
    close(input);
    lxc_container_put(c);
    return result;
}
