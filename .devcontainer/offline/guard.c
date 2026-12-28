#define _GNU_SOURCE
#include <fcntl.h>
#include <linux/landlock.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/syscall.h>
#include <unistd.h>

static int checked(int result) {
    if (result < 0) {
        perror("SCB write guard");
        exit(125);
    }
    return result;
}

static void allow(int rules, const char *path, unsigned long long access) {
    struct landlock_path_beneath_attr grant = {
        .allowed_access = access,
        .parent_fd = checked(open(path, O_PATH | O_CLOEXEC | O_NOFOLLOW))
    };
    checked(syscall(SYS_landlock_add_rule, rules, LANDLOCK_RULE_PATH_BENEATH, &grant, 0));
    close(grant.parent_fd);
}

int main(int argc, char **argv) {
    if (argc < 3 || getuid() == 0) return 125;
    const struct landlock_ruleset_attr policy = {
        .handled_access_fs =
            LANDLOCK_ACCESS_FS_WRITE_FILE | LANDLOCK_ACCESS_FS_TRUNCATE |
            LANDLOCK_ACCESS_FS_REMOVE_DIR | LANDLOCK_ACCESS_FS_REMOVE_FILE |
            LANDLOCK_ACCESS_FS_MAKE_CHAR | LANDLOCK_ACCESS_FS_MAKE_DIR |
            LANDLOCK_ACCESS_FS_MAKE_REG | LANDLOCK_ACCESS_FS_MAKE_SOCK |
            LANDLOCK_ACCESS_FS_MAKE_FIFO | LANDLOCK_ACCESS_FS_MAKE_BLOCK |
            LANDLOCK_ACCESS_FS_MAKE_SYM | LANDLOCK_ACCESS_FS_REFER
    };
    int rules = checked(syscall(SYS_landlock_create_ruleset, &policy, sizeof policy, 0));
    allow(rules, argv[1], policy.handled_access_fs);
    int command = 2;
    while (command < argc && strcmp(argv[command], "--fixture") == 0) {
        if (command + 2 >= argc) return 125;
        allow(rules, argv[command + 1], policy.handled_access_fs);
        command += 2;
    }
    allow(rules, "/dev/null", LANDLOCK_ACCESS_FS_WRITE_FILE | LANDLOCK_ACCESS_FS_TRUNCATE);
    checked(prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0));
    checked(syscall(SYS_landlock_restrict_self, rules, 0));
    close(rules);
    execv(argv[command], argv + command);
    perror("SCB guarded command");
    return 125;
}
