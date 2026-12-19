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
