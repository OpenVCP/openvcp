// Keep liblxc's version-specific struct layout on the C side of the ABI.
#include <lxc/lxccontainer.h>
#include <stdio.h>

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
